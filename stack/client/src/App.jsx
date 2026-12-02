import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AdminRoute from './components/AdminRoute.jsx';
import Logo, { brandCell } from './components/Logo.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import { useStacks } from './context/StackContext.jsx';
import Catalog from './pages/user/Catalog.jsx';
import ComicDetails from './pages/user/ComicDetails.jsx';
import ComicStory from './pages/user/ComicStory.jsx';
import Genres from './pages/user/Genres.jsx';
import Publishers from './pages/user/Publishers.jsx';
import PublisherDetails from './pages/user/PublisherDetails.jsx';
import Decades from './pages/user/Decades.jsx';
import Authors from './pages/user/Authors.jsx';
import AuthorDetails from './pages/user/AuthorDetails.jsx';
import Timeline from './pages/user/Timeline.jsx';
import StackView from './pages/user/StackView.jsx';
import Finished from './pages/user/Finished.jsx';
import ReadingPile from './pages/user/ReadingPile.jsx';
import Login from './pages/admin/Login.jsx';
import ManageList from './pages/admin/ManageList.jsx';

// Header search writes ?q= into the catalog URL, so it works from any page.
function SearchBox() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const urlQ = pathname === '/' ? params.get('q') ?? '' : '';
  const [text, setText] = useState(urlQ);

  useEffect(() => setText(urlQ), [urlQ]);

  const onChange = (e) => {
    setText(e.target.value);
    const next = new URLSearchParams(pathname === '/' ? params : undefined);
    if (e.target.value.trim()) next.set('q', e.target.value); else next.delete('q');
    const qs = next.toString();
    navigate(qs ? `/?${qs}` : '/', { replace: pathname === '/' });
  };

  return (
    <label className="order-last flex h-11 w-full items-center gap-2.5 rounded-[10px] bg-surface px-4 sm:order-none sm:mx-auto sm:max-w-[520px] sm:flex-1">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-muted" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
      <input
        type="search"
        value={text}
        onChange={onChange}
        aria-label="Search comics"
        placeholder="Search by Title or Author"
        className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:text-muted"
      />
    </label>
  );
}

// User header: logo, search, theme, reading pile. Admin pages use AdminHeader instead.
function UserHeader() {
  const { pile, finished } = useStacks();
  const { pathname } = useLocation();
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border px-4 py-[18px] sm:flex-nowrap sm:gap-5 sm:px-10">
      <Link to="/" className={`mr-auto sm:mr-0 ${brandCell}`}>
        <Logo />
      </Link>
      <SearchBox />
      <nav className="hidden flex-wrap items-center gap-1 lg:flex">
        {[
          ['/stack', 'Stack'],
          ['/genres', 'Genres'],
          ['/publishers', 'Publishers'],
          ['/authors', 'Authors'],
          ['/decades', 'Decades'],
          ['/timeline', 'Timeline'],
        ].map(([to, label]) => (
          <Link
            key={to}
            to={to}
            className={`flex h-11 items-center rounded-[10px] px-3 text-sm font-bold ${
              pathname === to ? 'bg-surface text-accent' : 'text-muted hover:bg-surface hover:text-text'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <ThemeToggle />
      <Link
        to="/pile"
        className="flex h-11 shrink-0 items-center gap-2 rounded-[10px] bg-text px-4 text-sm font-bold text-bg"
      >
        Reading Pile
        {pile.size > 0 && (
          <span className="rounded-[6px] bg-bg px-1.5 py-px text-xs font-extrabold text-text">{pile.size}</span>
        )}
      </Link>
      <Link
        to="/finished"
        className={`flex h-11 shrink-0 items-center gap-2 rounded-[10px] px-4 text-sm font-bold ${
          pathname === '/finished' ? 'bg-surface text-accent' : 'bg-surface text-text hover:bg-active'
        }`}
      >
        Finished
        {finished.count() > 0 && (
          <span className="rounded-[6px] bg-bg px-1.5 py-px text-xs font-extrabold text-text">{finished.count()}</span>
        )}
      </Link>
    </header>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const admin = pathname.startsWith('/admin');
  return (
    // App shell: the header stays put and only the area under it scrolls. User pages scroll in this
    // wrapper (the catalog splits it into two scroll areas on desktop); admin pages bring their own header.
    <div className="flex h-dvh flex-col">
      {!admin && <UserHeader />}
      <div className={admin ? 'flex min-h-0 flex-1 flex-col' : 'min-h-0 flex-1 overflow-y-auto'}>
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/comics/:id" element={<ComicDetails />} />
          <Route path="/comics/:id/story" element={<ComicStory />} />
          <Route path="/genres" element={<Genres />} />
          <Route path="/publishers" element={<Publishers />} />
          <Route path="/publishers/:name" element={<PublisherDetails />} />
          <Route path="/decades" element={<Decades />} />
          <Route path="/authors" element={<Authors />} />
          <Route path="/authors/:name" element={<AuthorDetails />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/stack" element={<StackView />} />
          <Route path="/finished" element={<Finished />} />
          <Route path="/pile" element={<ReadingPile />} />
          <Route path="/admin/login" element={<Login />} />
          <Route path="/admin" element={<AdminRoute />}>
            <Route index element={<Navigate to="comics" replace />} />
            <Route path=":kind" element={<ManageList />} />
          </Route>
        </Routes>
      </div>
    </div>
  );
}
