import { ViewTransition, type ReactNode } from 'react';

export default function Template({ children }: { children: ReactNode }) {
  return <ViewTransition default="auto">{children}</ViewTransition>;
}
