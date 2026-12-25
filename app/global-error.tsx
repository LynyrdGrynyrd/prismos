'use client';

import { useEffect, type CSSProperties } from 'react';
import { CopyErrorDetails } from '@/shared/components/CopyErrorDetails';

const BUTTON: CSSProperties = {
  border: '1px solid #1e3a5f',
  borderRadius: '0.375rem',
  padding: '0.5rem 1rem',
  background: '#1e3a5f',
  color: '#ffffff',
  font: 'inherit',
  cursor: 'pointer',
  textDecoration: 'none',
};

// Replaces the root layout when it fails, so it renders its own document without the app's CSS or theme.
// Reload reloads the page, query string included. Without JavaScript it submits the form, as Next's built-in
// global error does: a full load of the same path.
export default function GlobalError({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          background: '#ffffff',
          color: '#111827',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <title>Something went wrong | PrismOS</title>
        <main
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1rem',
            padding: '1.5rem',
            textAlign: 'center',
          }}
        >
          <h1 style={{ margin: 0, fontSize: '1.875rem', fontWeight: 600 }}>
            Something went wrong
          </h1>
          <form>
            <button
              type="submit"
              onClick={(event) => {
                event.preventDefault();
                window.location.reload();
              }}
              style={BUTTON}
            >
              Reload
            </button>
          </form>
          <CopyErrorDetails error={error} style={{ ...BUTTON, background: '#ffffff', color: '#1e3a5f' }} />
        </main>
      </body>
    </html>
  );
}
