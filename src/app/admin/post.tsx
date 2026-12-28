import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useData } from '@/lib/league';
import { ScoreEntry } from '@/lib/ScoreEntry';
import { M, Screen, Select } from '@/lib/ui';

export default function Post() {
  const { data } = useData(), router = useRouter(), [who, setWho] = useState<string | null>(null);
  return <Screen><Select label="Player" value={who} onChange={setWho} options={data.members.filter((m) => m.active).map((m) => [m.id, m.name])} /><M>Use this when a player missed the deadline. Their playing partner still attests it.</M>{who && <ScoreEntry key={who} member={who} commissioner onDone={() => router.back()} />}</Screen>;
}
