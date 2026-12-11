const season = "S1";

export function init() {
  return { coins: 150, cards: ["Spark"], shop: [{ card: "Ward", price: 100, sold: false }], wins: 0, played: 0, rating: 1000 };
}

export function view(account) {
  const { coins, cards, shop, wins, played } = account;
  return { coins, cards, shop, wins, played };
}

export function act(account, name, args) {
  if (name !== "buy" || !Number.isInteger(args?.slot)) return { reject: "Choose a shop slot." };
  const offer = account.shop[args.slot - 1];
  if (!offer || offer.sold) return { reject: "This card is sold out." };
  if (account.coins < offer.price) return { reject: "You need more coins." };
  const next = {
    ...account, coins: account.coins - offer.price, cards: [...account.cards, offer.card],
    shop: account.shop.map((entry, i) => i === args.slot - 1 ? { ...entry, sold: true } : entry),
  };
  return { account: next, result: { card: offer.card, coins: next.coins } };
}

export function setup(accounts) {
  return { setup: { decks: accounts.map(account => account?.cards?.slice(0, 4) ?? ["Spark"]) }, season };
}

export function settle(accounts, match) {
  if (match.endReason !== "completed" || !match.report) return { accounts };
  const upgraded = accounts.map((account, seat) => {
    const won = match.report.winner === seat;
    return {
      ...account, played: account.played + 1, wins: account.wins + Number(won),
      coins: account.coins + (won ? 12 : 5), rating: account.rating + (won ? 20 : -12),
    };
  });
  return {
    accounts: upgraded,
    boards: accounts.map((_, seat) => ({ board: "duel", seat, score: match.report.winner === seat ? 3 : 1, mode: "add" })),
    ratings: upgraded.map((account, seat) => ({ queue: "ranked", seat, rating: account.rating })),
  };
}
