import { Bug, Loader2, LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { ThemeToggle } from './theme';
import { UserAvatar } from './UserAvatar';

interface Props {
  page: 'labs' | 'profile';
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
}

export function DashboardHeader({ page, isLoggingOut, onLogout }: Props) {
  const { user } = useAuth();
  const isProfile = page === 'profile';
  const brand = (
    <>
      <Bug aria-hidden="true" className="size-4 shrink-0 stroke-[1.75] text-lab-accent" />
      <span className="text-[13px] font-medium tracking-tight">DebugLabs</span>
    </>
  );
  const LogoutIcon = isLoggingOut ? Loader2 : LogOut;

  return (
    <header
      className={`sticky top-0 z-20 mx-auto px-4 pt-3 ${isProfile ? 'max-w-6xl sm:px-8' : 'sm:px-6'}`}
    >
      <nav
        aria-label="Main navigation"
        className={`glass mx-auto flex h-12 items-center justify-between gap-2 rounded-full px-3 sm:px-5 ${isProfile ? '' : 'max-w-3xl'}`}
      >
        {isProfile ? (
          <Link
            to="/"
            aria-label="DebugLabs home"
            className="flex shrink-0 items-center gap-2 rounded-full py-1 text-lab-ink transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lab-positive"
          >
            {brand}
          </Link>
        ) : (
          <div className="flex shrink-0 items-center gap-2">{brand}</div>
        )}

        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          {!isProfile && (
            <Link
              to="/profile"
              title={`View ${user?.displayName || 'profile'} dashboard`}
              aria-label={`Open profile dashboard for ${user?.displayName || 'user'}`}
              className="flex h-8 min-w-0 items-center gap-2 rounded-full pr-2.5 pl-1 text-xs text-lab-secondary transition-colors hover:bg-lab-line/10 hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive"
            >
              <UserAvatar name={user?.displayName} avatarUrl={user?.avatarUrl} size="sm" />
              <span className="max-w-20 truncate sm:max-w-32">{user?.displayName}</span>
            </Link>
          )}
          <ThemeToggle />
          <button
            type="button"
            onClick={() => void onLogout()}
            disabled={isLoggingOut}
            className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs text-lab-muted transition-colors hover:bg-lab-line/10 hover:text-lab-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lab-positive disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogoutIcon
              aria-hidden="true"
              className={isLoggingOut ? 'size-4 motion-safe:animate-spin' : 'size-4'}
            />
            Logout
          </button>
        </div>
      </nav>
    </header>
  );
}
