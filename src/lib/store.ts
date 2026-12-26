import { prisma } from "@/lib/prisma";

export async function getOrCreateDefaultStore() {
  // Upsert avoids race conditions when multiple requests initialize the
  // default merchant at the same time (e.g. parallel dashboard fetches).
  const user = await prisma.user.upsert({
    where: { email: "merchant@zorith.com" },
    update: {},
    create: {
      email: "merchant@zorith.com",
      name: "Zorith Merchant",
      provider: "email",
    },
  });

  let store = await prisma.store.findFirst({ where: { ownerId: user.id } });
  if (!store) {
    store = await prisma.store.upsert({
      where: { slug: "zorith-store" },
      update: { ownerId: user.id },
      create: {
        name: "Zorith Store",
        slug: "zorith-store",
        ownerId: user.id,
      },
    });
  }
  return { user, store };
}
