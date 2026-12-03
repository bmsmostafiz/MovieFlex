import { BrowserRouter, Navigate, Outlet, Route, Routes, useParams } from 'react-router-dom';
import { AppProvider } from './context/AppContext.tsx';
import { Navbar } from './components/layout/Navbar.tsx';
import { Footer } from './components/layout/Footer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { CatalogPage } from './pages/CatalogPage.tsx';
import { GenresPage } from './pages/GenresPage.tsx';
import { GenreDetailPage } from './pages/GenreDetailPage.tsx';
import { SearchPage } from './pages/SearchPage.tsx';
import { MovieDetailPage } from './pages/MovieDetailPage.tsx';
import { SeriesDetailPage } from './pages/SeriesDetailPage.tsx';
import { InfoPage } from './pages/InfoPages.tsx';
import { AdminLayout } from './components/admin/AdminLayout.tsx';
import { AdminLoginPage } from './pages/admin/AdminLoginPage.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';
import { AdminMoviesPage } from './pages/admin/AdminMoviesPage.tsx';
import { AdminMovieFormPage } from './pages/admin/AdminMovieFormPage.tsx';
import { AdminSeriesPage } from './pages/admin/AdminSeriesPage.tsx';
import { AdminSeriesFormPage } from './pages/admin/AdminSeriesFormPage.tsx';
import { AdminGenresPage } from './pages/admin/AdminGenresPage.tsx';
import { AdminAdsPage } from './pages/admin/AdminAdsPage.tsx';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage.tsx';

function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#080B14] text-white">
      <Navbar />
      <div className="flex-1">
        <Outlet />
      </div>
      <Footer />
    </div>
  );
}

function WatchMovieRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={slug ? `/movie/${slug}` : '/movies'} replace />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Catalog & Torrent Download Routes (No Login Required; No Full-Movie Streaming) */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/movies" element={<CatalogPage mode="movies" />} />
            <Route path="/series" element={<CatalogPage mode="series" />} />
            <Route path="/latest" element={<CatalogPage mode="latest" />} />
            <Route path="/genres" element={<GenresPage />} />
            <Route path="/genre/:slug" element={<GenreDetailPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/movie/:slug" element={<MovieDetailPage />} />
            <Route path="/series/:slug" element={<SeriesDetailPage />} />
            <Route path="/watch/movie/:slug" element={<WatchMovieRedirect />} />
            <Route path="/watch/episode/:episodeId" element={<Navigate to="/series" replace />} />
            <Route path="/about" element={<InfoPage page="about" />} />
            <Route path="/contact" element={<InfoPage page="contact" />} />
            <Route path="/privacy" element={<InfoPage page="privacy" />} />
            <Route path="/terms" element={<InfoPage page="terms" />} />
            <Route path="/dmca" element={<InfoPage page="dmca" />} />
          </Route>

          {/* Admin Authentication & Protected Dashboard */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="movies" element={<AdminMoviesPage />} />
            <Route path="movies/new" element={<AdminMovieFormPage />} />
            <Route path="movies/:id" element={<AdminMovieFormPage />} />
            <Route path="series" element={<AdminSeriesPage />} />
            <Route path="series/new" element={<AdminSeriesFormPage />} />
            <Route path="series/:id" element={<AdminSeriesFormPage />} />
            <Route path="genres" element={<AdminGenresPage />} />
            <Route path="advertisements" element={<AdminAdsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
