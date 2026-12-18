import { Link } from 'react-router';
import { Bell } from 'lucide-react';
import SimpleBar from 'simplebar-react';
import 'simplebar-react/dist/simplebar.min.css';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from 'src/components/ui/dropdown-menu';
import { Button } from 'src/components/ui/button';
import { cn } from 'src/lib/utils';
import { useAccessControl, useAuth, useNotifications, usePatient } from 'src/context/pakhealth/hooks';
import { formatDateTime } from 'src/utils/pakhealth/format';
import { notificationVisible } from 'src/utils/pakhealth/privacy';

const Notifications = ({ className }: { className?: string }) => {
  const { session } = useAuth();
  const { patients } = usePatient();
  const { access } = useAccessControl();
  const { notifications, markRead, markAllRead } = useNotifications();
  const visible = notifications.filter((item) => (
    notificationVisible(item, session?.role ?? 'patient', patients, access)
  ));
  const unreadCount = visible.filter((item) => !item.read).length;

  return (
    <div className={cn('', className)}>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Open notifications">
          <div className="relative cursor-pointer">
            {unreadCount > 0 && (
              <span className="absolute end-2 top-1 z-1 h-2.5 w-2.5 rounded-full bg-destructive" />
            )}
            <div className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-primary/5">
              <Bell className="size-5" />
            </div>
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-80 p-0" align="end">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <p className="text-sm font-medium">Notifications</p>
            <Button type="button" variant="ghost" size="sm" onClick={markAllRead}>Mark all read</Button>
          </div>
          <SimpleBar style={{ maxHeight: 320 }}>
            {visible.length === 0 && <p className="p-4 text-sm text-muted-foreground">No notifications yet.</p>}
            {visible.slice(0, 8).map((item) => (
              <Link
                key={item.id}
                to={item.href ?? '/'}
                onClick={() => markRead(item.id)}
                className={cn('block border-b px-3 py-2 text-sm hover:bg-muted', !item.read && 'bg-primary/5')}
              >
                <p className="font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.body}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(item.createdAt)}</p>
              </Link>
            ))}
          </SimpleBar>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default Notifications;
