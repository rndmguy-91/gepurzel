import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { RecipeImagesService } from './recipe-images.service';

@Controller('recipe-images')
export class RecipeImagesController {
  constructor(private readonly images: RecipeImagesService) {}

  /** Ein geändertes Bild bekommt eine neue Kennung, daher darf der Browser es lange behalten */
  @Get(':id')
  @Header('Cache-Control', 'private, max-age=31536000, immutable')
  async read(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('size') size?: string,
  ): Promise<StreamableFile> {
    const { data, mimeType } = await this.images.read(
      auth.household.id,
      id,
      size === 'thumb' ? 'thumb' : 'full',
    );
    return new StreamableFile(data, { type: mimeType, length: data.length });
  }
}
