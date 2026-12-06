import type { Metadata } from 'next';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  EmptyState,
  EnsoMark,
  SectionHeading,
  Skeleton,
} from '@kuroha/ui';

export const metadata: Metadata = {
  title: 'Design',
  description: 'Internal KUROHA design system reference.',
  robots: { index: false, follow: false },
};

export default function DesignPage() {
  return (
    <Container className="space-y-16 py-16 sm:py-20">
      <header className="max-w-2xl space-y-4">
        <Badge variant="accent">Internal</Badge>
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
          KUROHA design reference
        </h1>
        <p className="text-lg text-text-muted">
          Primitives, tokens, and worst-case content in one place. Not linked from the portal.
        </p>
      </header>

      <section aria-labelledby="design-type" className="space-y-6">
        <SectionHeading
          eyebrow="Foundations"
          title="Typography"
          description="Exo 2 carries the interface; Inter carries long-form reading."
        />
        <div className="space-y-3">
          <p className="font-display text-4xl font-semibold tracking-tight">Display · Exo 2</p>
          <p className="font-display text-2xl font-semibold">Heading level two</p>
          <p className="text-base leading-relaxed text-text-muted">
            Body copy is Inter at 1rem with relaxed leading. Reading surfaces widen to 65&ndash;80
            characters per line, and paragraphs balance their last line.
          </p>
          <p className="font-mono text-sm text-text-subtle">mono · 0x1F4A1 · ∑ 42</p>
        </div>
      </section>

      <section aria-labelledby="design-buttons" className="space-y-6">
        <SectionHeading eyebrow="Actions" title="Buttons" />
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      <section aria-labelledby="design-badges" className="space-y-6">
        <SectionHeading eyebrow="Labels" title="Badges" />
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Neutral</Badge>
          <Badge variant="accent">Accent</Badge>
          <Badge variant="success">Success</Badge>
          <Badge variant="warning">Warning</Badge>
          <Badge variant="danger">Danger</Badge>
        </div>
      </section>

      <section aria-labelledby="design-cards" className="space-y-6">
        <SectionHeading eyebrow="Surfaces" title="Cards" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Default card</CardTitle>
              <CardDescription>A quiet surface with a hairline border.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-text-muted">
              Content sits on the same surface.
            </CardContent>
          </Card>
          <Card variant="interactive">
            <CardHeader>
              <CardTitle>Interactive card</CardTitle>
              <CardDescription>Border strengthens on hover or focus within.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-text-muted">
              Used for wiki and category tiles.
            </CardContent>
          </Card>
          <Card variant="stat">
            <CardHeader>
              <CardDescription>Articles</CardDescription>
              <CardTitle className="text-3xl tabular-nums">1 284</CardTitle>
            </CardHeader>
          </Card>
        </div>
      </section>

      <section aria-labelledby="design-states" className="space-y-6">
        <SectionHeading eyebrow="States" title="Loading and empty" />
        <div className="grid gap-10 sm:grid-cols-2">
          <div className="space-y-3">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <div className="flex items-center gap-3 pt-2">
              <Skeleton className="size-10 rounded-full" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <EmptyState
            title="Nothing here yet"
            description="An empty screen is an invitation to act, not a dead end."
            action={
              <Button size="sm" variant="secondary">
                Create the first page
              </Button>
            }
          />
        </div>
      </section>

      <section aria-labelledby="design-enso" className="space-y-6">
        <SectionHeading
          eyebrow="Mark"
          title="Enso"
          description="The incomplete circle: drawn once on entry, quiet everywhere else."
        />
        <div className="flex flex-wrap items-center gap-8">
          <EnsoMark className="size-24 text-accent/40" />
          <EnsoMark draw className="size-24 text-accent" />
          <EnsoMark className="size-12 text-text-subtle" />
        </div>
      </section>

      <section aria-labelledby="design-worst" className="space-y-6">
        <SectionHeading
          eyebrow="Stress test"
          title="Worst case"
          description="Long unbreakable strings, emoji, missing fields, and extreme numbers."
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>
                Supercalifragilisticexpialidocious-encyclopedia-of-very-long-titles
              </CardTitle>
              <CardDescription>by María-José Fernández de la Vega y del Río</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-text-subtle">
              <p className="tabular-nums">999 999 999 articles · 12 languages</p>
              <p>🀄 絵文字 · 日本語 · العربية · 한국어</p>
              <p className="break-all">
                https://kuroha.org/w/a-very-long-slug-that-keeps-going-and-going/
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Empty description</CardDescription>
              <CardTitle>One-word</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-text-subtle">0 articles · updated never</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="tabular-nums">−0.0000001%</CardTitle>
              <CardDescription>Extreme numeric labels align with tabular figures.</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>
    </Container>
  );
}
