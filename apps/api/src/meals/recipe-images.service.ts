import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  HttpException,
} from '@nestjs/common';
import sharp from 'sharp';
import { stepText, type RecipeContent, type RecipeImageJob } from '@gepurzel/shared';
import { AI_TOO_MANY, describeAiError } from '../ai/providers/ai.errors';
import { AiUsage } from '../ai/providers/ai.usage';
import { OpenAiProvider } from '../ai/providers/openai.provider';
import { PrismaService } from '../prisma/prisma.service';

const FORMATS = new Set(['jpeg', 'png', 'webp']);
const GENERATE_TIMEOUT_MS = 180_000;

/** Einheitlicher Stil aller erzeugten Rezeptbilder */
export function imagePrompt(recipe: RecipeContent): string {
  const ingredients = recipe.ingredients.map((i) => i.name).join(', ');
  const steps = recipe.steps
    .map((s) => stepText(s, recipe.ingredients))
    .join(' ')
    .slice(0, 1200);
  return `Realistische, appetitliche Food-Fotografie des fertig angerichteten Gerichts „${recipe.title}“.
Zutaten: ${ingredients}.
So wird es zubereitet (bestimmt, wie das fertige Gericht aussieht): ${steps}
Stil, immer gleich: ein schlichter Keramikteller oder eine Schale auf hellem, warmem Holztisch, weiches Tageslicht von links, Blickwinkel etwa 45 Grad, geringe Schärfentiefe, ruhiger heller Hintergrund, natürliche Farben, hausgemacht und hochwertig.
Nur Zutaten zeigen, die im Rezept vorkommen. Keine Menschen, keine Hände, kein Text, keine Logos.`;
}

/**
 * Rezeptbilder: verkleinert und ohne Aufnahmedaten (z. B. Standort) in der Datenbank. Ein
 * erzeugtes Bild kann eine Minute dauern und entsteht deshalb im Hintergrund.
 */
@Injectable()
export class RecipeImagesService {
  private readonly logger = new Logger(RecipeImagesService.name);
  private readonly jobs = new Map<string, RecipeImageJob>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: OpenAiProvider,
    private readonly usage: AiUsage,
  ) {}

  job(recipeId: string): RecipeImageJob | null {
    return this.jobs.get(recipeId) ?? null;
  }

  /** Bild ausliefern, nur für den Haushalt des Rezepts */
  async read(householdId: string, id: string, size: 'full' | 'thumb') {
    const row = await this.prisma.recipeImage.findFirst({
      where: { id, recipe: { householdId } },
      select: { mimeType: true, full: size === 'full', thumb: size === 'thumb' },
    });
    if (!row) throw new NotFoundException('Bild nicht gefunden');
    return { mimeType: row.mimeType, data: Buffer.from((row.full ?? row.thumb)!) };
  }

  private async assertRecipe(householdId: string, recipeId: string): Promise<void> {
    const row = await this.prisma.recipe.findFirst({ where: { id: recipeId, householdId } });
    if (!row) throw new NotFoundException('Rezept nicht gefunden');
  }

  async upload(householdId: string, recipeId: string, base64: string): Promise<void> {
    await this.assertRecipe(householdId, recipeId);
    await this.store(recipeId, Buffer.from(base64, 'base64'));
    this.jobs.delete(recipeId);
  }

  private async store(recipeId: string, source: Buffer): Promise<void> {
    let full: Buffer;
    let thumb: Buffer;
    try {
      const image = sharp(source, { limitInputPixels: 50_000_000 });
      const { format } = await image.metadata();
      if (!FORMATS.has(format ?? '')) throw new Error('Format');
      // rotate(): Ausrichtung übernehmen, danach fallen alle Metadaten weg
      const upright = image.rotate();
      [full, thumb] = await Promise.all([
        upright
          .clone()
          .resize(1600, 1200, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 80, mozjpeg: true })
          .toBuffer(),
        upright.clone().resize(400, 400, { fit: 'cover' }).jpeg({ quality: 76 }).toBuffer(),
      ]);
    } catch {
      throw new BadRequestException('Das Bild kann nicht gelesen werden (JPEG, PNG oder WebP)');
    }
    await this.prisma.$transaction([
      this.prisma.recipeImage.deleteMany({ where: { recipeId } }),
      this.prisma.recipeImage.create({
        data: {
          recipeId,
          mimeType: 'image/jpeg',
          full: new Uint8Array(full),
          thumb: new Uint8Array(thumb),
        },
      }),
    ]);
  }

  async copy(fromRecipeId: string, toRecipeId: string): Promise<void> {
    const row = await this.prisma.recipeImage.findUnique({ where: { recipeId: fromRecipeId } });
    if (!row) return;
    const { mimeType, full, thumb } = row;
    await this.prisma.recipeImage.create({
      data: { recipeId: toRecipeId, mimeType, full, thumb },
    });
  }

  async remove(householdId: string, recipeId: string): Promise<void> {
    await this.assertRecipe(householdId, recipeId);
    await this.prisma.recipeImage.deleteMany({ where: { recipeId } });
  }

  /** Startet die Erzeugung; das Ergebnis erscheint am Rezept, sobald es fertig ist */
  async generate(
    householdId: string,
    userId: string,
    recipeId: string,
    content: RecipeContent,
  ): Promise<void> {
    await this.assertRecipe(householdId, recipeId);
    if (this.jobs.get(recipeId)?.status === 'pending') return;
    if (!this.provider.available) {
      throw new ServiceUnavailableException('Die KI ist noch nicht eingerichtet');
    }
    if (!this.usage.allow(userId)) throw new HttpException(AI_TOO_MANY, 429);
    this.jobs.set(recipeId, { status: 'pending' });
    void this.provider
      .createImage(imagePrompt(content), GENERATE_TIMEOUT_MS)
      .then((image) => this.store(recipeId, image))
      .then(() => this.jobs.delete(recipeId))
      .catch((error: unknown) => {
        this.jobs.set(recipeId, {
          status: 'error',
          message: describeAiError(error, this.logger),
        });
      });
  }
}
