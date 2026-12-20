import { Link } from 'react-router';
import { HeartPulse } from 'lucide-react';

const FullLogo = () => {
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <HeartPulse className="size-4" />
      </span>
      <span className="hide-menu min-w-0 leading-tight">
        <span className="block truncate text-sm font-semibold text-foreground">PakHealth AI</span>
        <span className="block truncate text-[10px] text-muted-foreground">Clinical records</span>
      </span>
    </Link>
  );
};

export default FullLogo;
