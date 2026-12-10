/**
 * @-mentions in internal notes: the body stores `@[Sara](staff:<uuid>)`. Only internal notes keep the token; a public
 * reply has it reduced to the plain name, so a staff id never reaches the user.
 */

const TOKEN = /@\[([^\]\n]{1,60})\]\(staff:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)/gi

export const mentionToken = (name: string, staffId: string) => `@[${name.replace(/[\]\n]/g, '').slice(0, 60)}](staff:${staffId})`

/** Distinct staff ids named in a note, in order, at most 10. */
export function parseMentions(body: string): string[] {
  const ids: string[] = []
  for (const m of body.matchAll(TOKEN)) {
    const id = m[2]!.toLowerCase()
    if (!ids.includes(id)) ids.push(id)
  }
  return ids.slice(0, 10)
}

/** A public reply: mention tokens become plain "@Name". */
export const stripMentions = (body: string): string => body.replace(TOKEN, (_, name: string) => `@${name}`)
