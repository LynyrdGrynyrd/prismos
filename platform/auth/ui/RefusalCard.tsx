import Link from 'next/link';
import { PageHeader } from '@/shared/components/PageHeader';
import { Card, CardFooter, CardHeader } from '@/shared/ui/card';

/** In place of a form that cannot succeed, such as one behind a used link: why, and the way to sign in. */
export function RefusalCard({ title }: { title: string }) {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <PageHeader title={title} />
      </CardHeader>
      <CardFooter className="justify-center">
        <Link href="/sign-in" className="text-sm text-primary underline underline-offset-4">
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
