import { useNavigate } from 'react-router-dom';
import Page, { Card } from '../components/layout/Page.jsx';
import PlayerSearch from '../components/stats/PlayerSearch.jsx';
import PlayerBrowser from '../components/player/PlayerBrowser.jsx';

export default function PlayersPage() {
  const navigate = useNavigate();
  return (
    <Page title="Players" subtitle="Search for any NBA player to see their percentile profile, shot chart, career trends, salary and game logs. Use Stat filter to find players who clear your per-game thresholds.">
      <Card>
        <PlayerSearch onSelect={(p) => navigate(`/players/${p.id}`)} placeholder="Type a player name, e.g. Curry" />
      </Card>
      <PlayerBrowser withStatFilter readUrl />
    </Page>
  );
}
