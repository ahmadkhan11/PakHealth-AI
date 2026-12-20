import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Button } from 'src/components/ui/button';
import { hasRecentChunkReload, markChunkReload } from 'src/lib/chunkReload';

function errorMessage(error: unknown) {
  if (isRouteErrorResponse(error)) return error.statusText || 'The page could not be opened.';
  if (error instanceof Error) return error.message;
  return 'The page could not be opened.';
}

function isStaleChunkError(error: unknown) {
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(errorMessage(error));
}

export default function RouteErrorPage() {
  const error = useRouteError();
  const staleChunk = isStaleChunkError(error);

  useEffect(() => {
    if (!staleChunk) return;
    if (hasRecentChunkReload()) return;
    markChunkReload();
    window.location.reload();
  }, [staleChunk]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-start justify-center gap-3 p-6">
      <h1 className="text-xl font-semibold">This page needs a refresh</h1>
      <p className="text-sm text-muted-foreground">
        {staleChunk
          ? 'A newer version of PakHealth AI was published. Reload to open the latest screens.'
          : errorMessage(error)}
      </p>
      <Button type="button" onClick={() => window.location.reload()}>Reload</Button>
    </div>
  );
}
