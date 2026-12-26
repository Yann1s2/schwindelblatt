import type { Snapshot } from '../shared/protocol.ts'

// Use the public scores only. Voters and authors stay hidden until the server reveals them.
export function standings({ members, game, me }: Snapshot) {
  const g = game!
  const rows = members.map((member) => {
    const { points, done } = g.players[member.id]
    const gain = g.results?.[member.id]?.points ?? 0
    return { ...member, points, done, gain, before: points - gain, mine: member.id === me }
  })
  return rows
    .map((row) => ({
      ...row,
      rank: 1 + rows.filter((m) => m.points > row.points).length,
      oldRank: 1 + rows.filter((m) => m.before > row.before).length,
    }))
    .sort((a, b) => a.rank - b.rank || a.oldRank - b.oldRank)
}
export type Standing = ReturnType<typeof standings>[number]
