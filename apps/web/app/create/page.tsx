import { CheckCircle2, ShieldCheck, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Card, CardDescription, CardHeader, CardTitle, Container, SectionHeading } from '@kuroha/ui';

import { CreateWikiForm } from '@/components/wiki/create-wiki-form';
import { createPageMetadata } from '@/lib/metadata';
import { t } from '@/lib/i18n';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = createPageMetadata({
  title: 'Create a Wiki',
  description: 'Create an independent wiki on KUROHA with a unique address, a clear purpose, and an auditable owner.',
  path: '/create',
});

export default async function CreateWikiPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const expectations = ru ? [
    { icon: Users, title: 'Вы становитесь владельцем', description: 'Создатель получает роль владельца. Участников и ограниченные роли можно добавить позже в настройках вики.' },
    { icon: ShieldCheck, title: 'Приватно по умолчанию', description: 'Новая вики создаётся как приватный черновик. Она не станет публичной, пока вы явно не активируете её и не выберете видимость.' },
    { icon: CheckCircle2, title: 'Создание фиксируется в аудите', description: 'Владение, изменения видимости и назначения ролей записываются в неизменяемый журнал аудита.' },
  ] : [
    { icon: Users, title: 'You become the owner', description: 'The creator receives the owner role. Members and limited roles can be added from the Wiki settings after creation.' },
    { icon: ShieldCheck, title: 'Private by default', description: 'A new Wiki is a private draft. Nothing is public until you explicitly activate it and set its visibility.' },
    { icon: CheckCircle2, title: 'The creation is audited', description: 'Ownership, visibility changes, and role assignments are written to the append-only audit trail.' },
  ];

  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Создание' : 'Create'}
        title={ru ? 'Начните с понятной цели' : 'Start with a clear purpose'}
        description={ru ? 'Вики — это управляемое пространство с владельцем, ролями и публичным адресом. Создайте её как приватный черновик, а затем пригласите тех, кто будет её поддерживать.' : 'A Wiki is a governed space with an owner, roles, and a public address. Create it as a private draft, then invite the people who will maintain it.'}
      />

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CreateWikiForm locale={locale} />

        <section aria-labelledby="creation-expectations">
          <h2 id="creation-expectations" className="font-display text-xl font-semibold text-text">
            {ru ? 'Как это работает' : 'How creation works'}
          </h2>
          <div className="mt-4 space-y-4">
            {expectations.map((item) => (
              <Card key={item.title}>
                <CardHeader>
                  <item.icon className="size-5 text-accent-text" aria-hidden="true" />
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-sm text-text-muted">
            {ru ? 'Не знаете, с чего начать? Загляните в ' : 'Not sure what to write first? Read the '}
            <Link href="/help" className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              {ru ? 'центр помощи' : 'help center'}
            </Link>{' '}
            {ru ? 'или отправьте ' : 'or send '}
            <Link href="/feedback" className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              {ru ? 'обратную связь' : 'beta feedback'}
            </Link>
            .
          </p>
        </section>
      </div>
    </Container>
  );
}
