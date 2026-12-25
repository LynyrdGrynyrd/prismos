import type { ServerDAL } from '@/composition/data/dal-server';
import { settled } from '@/composition/mcp/portfolio-answers';
import type { PortfolioReading } from '@/composition/mcp/read-export';
import { describeQueryError } from '@/db/query-error';

/** The portfolio cannot be read whole. The message is fit for the caller: it never quotes a query. */
export class PortfolioUnreadable extends Error {}

/** The team's portfolio as a page shows it, read from the database now. */
export async function readPortfolio(dal: ServerDAL): Promise<PortfolioReading> {
  const asOf = new Date().toISOString();
  const [projects, ideas, portfolio, gateReviews] = await Promise.all([dal.projects.list(), dal.ideas.list(), dal.portfolio.get(), dal.gateReviews.list()]).catch((error: unknown) => {
    const failed = describeQueryError(error);
    if (!failed) throw error;
    console.error('[api] A database call failed.', failed);
    throw new PortfolioUnreadable('The server could not read the portfolio.');
  });
  // An answer without them would pass for all there is.
  const unread = dal.unreadRecords();
  if (unread > 0) throw new PortfolioUnreadable(`${unread} stored ${unread === 1 ? 'record' : 'records'} could not be read. The server's log names what is wrong.`);
  return { data: settled({ projects, ideas, portfolio, gateReviews }), asOf };
}
