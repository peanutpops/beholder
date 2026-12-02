import { Prisma, PrismaClient, type Monster } from '@prisma/client';

const prisma = new PrismaClient();

interface MonsterSeed {
  name: string;
  ac: number;
  maxHp: number;
  speed: string;
  initiativeBonus: number;
  actions: Prisma.InputJsonValue;
}

function buildMonsterSeeds(): MonsterSeed[] {
  return [
    {
      name: 'Goblin',
      ac: 15,
      maxHp: 7,
      speed: '9 m',
      initiativeBonus: 2,
      actions: [
        {
          name: 'Cimitarra',
          attackBonus: 4,
          damageFormula: '1d6+2',
          description: 'Ataque corpo a corpo com arma.',
        },
      ],
    },
    {
      name: 'Lobo',
      ac: 13,
      maxHp: 11,
      speed: '12 m',
      initiativeBonus: 2,
      actions: [
        {
          name: 'Mordida',
          attackBonus: 4,
          damageFormula: '2d4+2',
          description: 'Ataque corpo a corpo com arma.',
        },
      ],
    },
    {
      name: 'Bugbear',
      ac: 16,
      maxHp: 27,
      speed: '9 m',
      initiativeBonus: 2,
      actions: [
        {
          name: 'Maça Estrela',
          attackBonus: 4,
          damageFormula: '2d8+2',
          description: 'Ataque corpo a corpo com arma.',
        },
      ],
    },
  ];
}

// ADR-003: instancia o combatente copiando as estatísticas do molde no momento da criação.
function buildCombatantSnapshot(monster: Monster, name: string, position: number) {
  return {
    templateId: monster.id,
    type: 'monster',
    name,
    initiative: null,
    initiativeBonus: monster.initiativeBonus,
    ac: monster.ac,
    maxHp: monster.maxHp,
    currentHp: monster.maxHp,
    tempHp: 0,
    speed: monster.speed,
    conditions: [],
    actions: monster.actions as Prisma.InputJsonValue,
    position,
  };
}

async function seedDatabase(): Promise<void> {
  const existingCampaign = await prisma.campaign.findFirst({
    where: { name: 'Mina Perdida' },
    select: { id: true },
  });

  if (existingCampaign) {
    console.log('Seed ignorado: campanha "Mina Perdida" já existe.');
    return;
  }

  await prisma.$transaction(async (transaction) => {
    const campaign = await transaction.campaign.create({
      data: { name: 'Mina Perdida', system: 'D&D 5e' },
    });

    await transaction.sessionNote.create({
      data: {
        campaignId: campaign.id,
        title: 'Sessão 1 — Estrada para Phandalin',
        content: 'Os aventureiros escoltam a carroça de suprimentos rumo a Phandalin.',
      },
    });

    const monsters = await Promise.all(
      buildMonsterSeeds().map((monsterSeed) =>
        transaction.monster.create({
          data: { campaignId: campaign.id, ...monsterSeed },
        }),
      ),
    );

    const [goblin, wolf] = monsters;

    await transaction.encounter.create({
      data: {
        campaignId: campaign.id,
        name: 'Emboscada',
        round: 1,
        turnIndex: 0,
        isActive: false,
        combatants: {
          create: [
            buildCombatantSnapshot(goblin, 'Goblin 1', 0),
            buildCombatantSnapshot(goblin, 'Goblin 2', 1),
            buildCombatantSnapshot(wolf, 'Lobo 1', 2),
          ],
        },
      },
    });
  });

  console.log('Seed concluído com sucesso.');
}

seedDatabase()
  .catch((error: unknown) => {
    console.error('Erro ao executar seed do banco de dados:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
