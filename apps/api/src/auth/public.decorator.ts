import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

/** Markiert einen Endpunkt als ohne Anmeldung erreichbar. Standard ist: Anmeldung erforderlich. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
