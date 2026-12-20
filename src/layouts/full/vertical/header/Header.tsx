import { useSidebar } from "src/components/ui/sidebar";
import { Button } from "src/components/ui/button";
import { PanelLeft } from 'lucide-react';
import { Separator } from "src/components/ui/separator";
import { cn } from "src/lib/utils";
import FullLogo from "../../shared/logo/FullLogo";
import Search from "./Search";
import Profile from "./Profile";
import LightDark from "./Light-Dark";
import Notifications from "./Notifications";
import { useAuth } from "src/context/pakhealth/hooks";
import { ROLE_LABEL } from "src/utils/pakhealth/labels";
import { appConfig } from "src/config/env";

const Header = () => {
  const { toggleSidebar } = useSidebar();
  const { session } = useAuth();

  return (
    <header className={cn('sticky top-0 z-2 border-b border-border bg-background')}>
      <nav>
        <div className="mx-auto flex flex-wrap items-center justify-between p-2">
          <div className="flex items-center gap-2">
            <div className="block lg:hidden">
              <FullLogo />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="cursor-pointer rounded-full p-2 transition hover:bg-primary/5"
              onClick={toggleSidebar}
              aria-label="Toggle navigation"
            >
              <PanelLeft size={21} />
            </Button>
            <Separator
              orientation="vertical"
              className="mr-4 ml-2 h-4 w-px self-center bg-border max-lg:hidden"
            />
            <div className="hidden sm:block">
              <Search />
            </div>
          </div>
          <div className="flex items-center gap-0 sm:gap-1">
            {appConfig.dataMode !== 'backend' && (
              <span className="me-2 hidden rounded-full bg-muted px-2.5 py-1 text-xs font-medium md:inline">
                Demo
              </span>
            )}
            {session && (
              <span className="me-2 hidden rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary md:inline">
                {ROLE_LABEL[session.role]}
              </span>
            )}
            <LightDark />
            <Notifications className="hidden sm:block" />
            <Profile />
          </div>
        </div>
      </nav>
    </header>
  );
};

export default Header;
