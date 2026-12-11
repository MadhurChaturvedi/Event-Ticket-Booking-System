import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <footer className="border-t border-hairline-soft bg-surface-soft py-6 text-center text-sm text-ink-muted">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          Stagepass Event Ticketing &middot; Instant seat reservation with real-time availability
        </div>
      </footer>
    </div>
  );
}
