-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "campaigns" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "system" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_notes" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "session_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monsters" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "ac" INTEGER NOT NULL,
    "max_hp" INTEGER NOT NULL,
    "speed" VARCHAR(50) NOT NULL,
    "initiative_bonus" INTEGER NOT NULL,
    "actions" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "monsters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "encounters" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "round" INTEGER NOT NULL DEFAULT 1,
    "turn_index" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "encounters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "combatants" (
    "id" UUID NOT NULL,
    "encounter_id" UUID NOT NULL,
    "template_id" UUID,
    "type" VARCHAR(10) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "initiative" INTEGER,
    "initiative_bonus" INTEGER,
    "ac" INTEGER,
    "max_hp" INTEGER,
    "current_hp" INTEGER,
    "temp_hp" INTEGER NOT NULL DEFAULT 0,
    "speed" VARCHAR(50),
    "conditions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "actions" JSONB NOT NULL DEFAULT '[]',
    "position" INTEGER NOT NULL,

    CONSTRAINT "combatants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_session_notes_campaign_id" ON "session_notes"("campaign_id");

-- CreateIndex
CREATE INDEX "idx_monsters_campaign_id" ON "monsters"("campaign_id");

-- CreateIndex
CREATE INDEX "idx_encounters_campaign_id" ON "encounters"("campaign_id");

-- CreateIndex
CREATE INDEX "idx_combatants_encounter_id_position" ON "combatants"("encounter_id", "position");

-- CreateIndex
CREATE INDEX "idx_combatants_template_id" ON "combatants"("template_id");

-- AddForeignKey
ALTER TABLE "session_notes" ADD CONSTRAINT "session_notes_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monsters" ADD CONSTRAINT "monsters_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combatants" ADD CONSTRAINT "combatants_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combatants" ADD CONSTRAINT "combatants_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "monsters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Regra de negócio (409 ACTIVE_ENCOUNTER_CONFLICT): no máximo 1 encontro ativo por campanha
CREATE UNIQUE INDEX uq_encounters_one_active_per_campaign
  ON encounters (campaign_id)
  WHERE is_active = true;

-- Limites do contrato em monsters
ALTER TABLE monsters
  ADD CONSTRAINT chk_monsters_ac CHECK (ac BETWEEN 0 AND 50),
  ADD CONSTRAINT chk_monsters_max_hp CHECK (max_hp BETWEEN 1 AND 10000),
  ADD CONSTRAINT chk_monsters_initiative_bonus CHECK (initiative_bonus BETWEEN -10 AND 20);

-- Limites do contrato em encounters
ALTER TABLE encounters
  ADD CONSTRAINT chk_encounters_round CHECK (round >= 1),
  ADD CONSTRAINT chk_encounters_turn_index CHECK (turn_index >= 0);

-- Limites do contrato em combatants
ALTER TABLE combatants
  ADD CONSTRAINT chk_combatants_type CHECK (type IN ('monster', 'pc')),
  ADD CONSTRAINT chk_combatants_ac CHECK (ac BETWEEN 0 AND 50),
  ADD CONSTRAINT chk_combatants_max_hp CHECK (max_hp BETWEEN 1 AND 10000),
  ADD CONSTRAINT chk_combatants_temp_hp CHECK (temp_hp >= 0),
  ADD CONSTRAINT chk_combatants_initiative_bonus CHECK (initiative_bonus BETWEEN -10 AND 20),
  ADD CONSTRAINT chk_combatants_position CHECK (position >= 0),
  -- Monstros sempre têm as estatísticas copiadas do molde; PJs podem deixá-las nulas (HU04)
  ADD CONSTRAINT chk_combatants_monster_stats CHECK (
    type = 'pc' OR (
      ac IS NOT NULL AND max_hp IS NOT NULL AND current_hp IS NOT NULL
      AND initiative_bonus IS NOT NULL AND speed IS NOT NULL
    )
  ),
  -- Apenas monstros referenciam um molde do bestiário
  ADD CONSTRAINT chk_combatants_template_only_monster CHECK (type = 'monster' OR template_id IS NULL);
