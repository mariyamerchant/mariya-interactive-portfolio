export const portfolioUpdateChannel = "mariya-portfolio-published";

export function announcePortfolioUpdate() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(portfolioUpdateChannel);
  channel.postMessage("changed");
  channel.close();
}
