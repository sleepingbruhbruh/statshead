import { lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/layout/Layout.jsx';

// Each page is its own chunk so the first load only fetches what the route needs.
const ChatPage = lazy(() => import('./pages/ChatPage.jsx'));
const PlayersPage = lazy(() => import('./pages/PlayersPage.jsx'));
const PlayerPage = lazy(() => import('./pages/PlayerPage.jsx'));
const ComparePage = lazy(() => import('./pages/ComparePage.jsx'));
const LeadersPage = lazy(() => import('./pages/LeadersPage.jsx'));
const FullLeadersPage = lazy(() => import('./pages/FullLeadersPage.jsx'));
const TeamsPage = lazy(() => import('./pages/TeamsPage.jsx'));
const TeamPage = lazy(() => import('./pages/TeamPage.jsx'));
const StandingsPage = lazy(() => import('./pages/StandingsPage.jsx'));
const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/chat/:id" element={<ChatPage />} />
        <Route path="/players" element={<PlayersPage />} />
        <Route path="/players/:id" element={<PlayerPage />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/leaders" element={<LeadersPage />} />
        <Route path="/leaders/full" element={<FullLeadersPage />} />
        <Route path="/filter" element={<Navigate to="/players" replace />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/teams/:id" element={<TeamPage />} />
        <Route path="/standings" element={<StandingsPage />} />
        <Route path="/login" element={<AuthPage />} />
      </Route>
    </Routes>
  );
}
