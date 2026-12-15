/**
 * @module Infrastructure/RenderLib/NewsroomDates
 * @description The date from which articles come from the restarted
 * newsroom. From then on an article has no coverage report, only files of
 * the aggregator's order list are published, and the renderer adds no fixed
 * political facts. The rules go by date and not by a folder's content,
 * because every build makes the old articles again, and they must stay as
 * they are.
 */

const FIRST_NEWSROOM_DATE = '2026-12-15';

/** True for an article date (YYYY-MM-DD) of the restarted newsroom. */
export function isNewsroomDate(date: string): boolean {
  return date >= FIRST_NEWSROOM_DATE;
}
