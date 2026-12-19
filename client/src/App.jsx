import { Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout.jsx';
import ChatPage from './pages/ChatPage.jsx';
import PlayersPage from './pages/PlayersPage.jsx';
import PlayerPage from './pages/PlayerPage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import LeadersPage from './pages/LeadersPage.jsx';
import FullLeadersPage from './pages/FullLeadersPage.jsx';
import QueryPage from './pages/QueryPage.jsx';
import TeamsPage from './pages/TeamsPage.jsx';
import TeamPage from './pages/TeamPage.jsx';
import HomePage from './pages/HomePage.jsx';
import AuthPage from './pages/AuthPage.jsx';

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
        <Route path="/filter" element={<QueryPage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/teams/:id" element={<TeamPage />} />
        <Route path="/login" element={<AuthPage />} />
      </Route>
    </Routes>
  );
}
