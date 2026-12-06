import type { Metadata } from 'next';

import { Alert, Container, SectionHeading } from '@kuroha/ui';

import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Terms',
  description:
    'Terms placeholder for the KUROHA preview. This page is not a published terms of use.',
  path: '/legal/terms',
});

export default async function TermsPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';

  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Правовая информация' : 'Legal'}
        title={ru ? 'Условия использования' : 'Terms of use'}
        description={
          ru
            ? 'Проверенные условия определят допустимое использование, лицензирование контента, модерацию и ответственность аккаунтов до запуска.'
            : 'Reviewed terms will define acceptable use, content licensing, moderation, and account responsibilities before launch.'
        }
      />

      <div className="mt-8 max-w-3xl space-y-8">
        <Alert variant="warning">
          {ru
            ? 'Эта страница — структурный placeholder, а не юридическое соглашение. Перед запуском требуется юридическая проверка.'
            : 'This page is a structural placeholder, not a legal agreement. Legal review is required before launch.'}
        </Alert>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">
            {ru ? 'Использование превью' : 'Preview use'}
          </h2>
          <p className="text-base leading-relaxed text-text-muted">
            {ru
              ? 'Превью предоставляется для оценки оболочки портала и дизайн-системы. Это не production-сервис: он может измениться или исчезнуть без предупреждения.'
              : 'The preview is provided for evaluation of the portal shell and design system. It is not a production service and may change or disappear without notice.'}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">
            {ru ? 'Без аккаунтов и пользовательского контента' : 'No accounts or user content'}
          </h2>
          <p className="text-base leading-relaxed text-text-muted">
            {ru
              ? 'Создание аккаунтов и вики, редактирование, комментарии, загрузки и модерация недоступны. Примерный контент носит иллюстративный характер и не должен считаться реальной записью сообщества.'
              : 'Account creation, wiki creation, editing, comments, uploads, and moderation are not available. Sample content is illustrative and must not be treated as a real community record.'}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-text">
            {ru ? 'Будущие условия и лицензирование' : 'Future terms and licensing'}
          </h2>
          <p className="text-base leading-relaxed text-text-muted">
            {ru
              ? 'Лицензионные умолчания для контента, условия для авторов, правила допустимого использования и апелляции по модерации будут определены с владельцем и проверены до открытия любого публичного механизма вклада.'
              : 'Content licensing defaults, contributor terms, acceptable-use rules, and moderation appeals will be decided with the owner and reviewed before any public contribution surface opens.'}
          </p>
        </section>
      </div>
    </Container>
  );
}
