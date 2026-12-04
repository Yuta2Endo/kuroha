import { SetMetadata } from '@nestjs/common';

export const PUBLIC_READ_KEY = 'kuroha:public-read';

/**
 * Marks a controller or handler as a public read path. The request interceptor
 * then sets `app.public = on` for its database transactions so the public
 * select policies can apply without granting a blanket bypass.
 */
export const PublicRead = () => SetMetadata(PUBLIC_READ_KEY, true);
