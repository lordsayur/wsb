<template>
  <TodayBoard
    :weekday="weekday"
    :dates="dates"
    :status="dayStatus"
    :busy="dayBusy"
    :lead="lead"
    :up-next="upNext"
    :elapsed-share="elapsedShare"
    :soon="nextSoon"
    :rows="strip"
    :list-label="t('home.dayListLabel')"
    :next-label="t('home.nextLabel')"
    :source="{ label: t('source.label'), name: t('source.name'), url: MORA_PAGE_URL }"
    :pending-time="t('state.pending')"
  />
</template>

<script setup lang="ts">
// specs/web/spec.md — the Today slide (`/today`), fed by the deck.
import { useI18n } from 'vue-i18n'
import { MORA_PAGE_URL } from '@wsb/data/mora'
import TodayBoard from '~/components/organisms/TodayBoard.vue'
import { useHomeDeckContext } from '~/composables/useHomeDeck'

const { t } = useI18n()
const { weekday, dates, dayStatus, dayBusy, lead, upNext, elapsedShare, nextSoon, strip } =
  useHomeDeckContext()
</script>
