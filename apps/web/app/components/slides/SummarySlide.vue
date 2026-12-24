<template>
  <HomeSummary
    :weekday="weekday"
    :dates="dates"
    :status="dayStatus"
    :busy="dayBusy"
    :lead="lead"
    :up-next="upNext"
    :strip="strip"
    :strip-label="t('home.stripLabel')"
    :elapsed-share="elapsedShare"
    :next-label="t('home.nextLabel')"
    :next-soon="nextSoon"
    :pending-time="t('state.pending')"
    :background="background"
    :district-label="t(`district.${district}`)"
    :night-unlit="nightUnlit"
  />
</template>

<script setup lang="ts">
// specs/web/spec.md — the summary slide (`/`), fed by the deck.
import { useI18n } from 'vue-i18n'
import HomeSummary from '~/components/organisms/HomeSummary.vue'
import { useHomeDeckContext } from '~/composables/useHomeDeck'
import { useSettings } from '~/composables/useSettings'

const { t } = useI18n()
const { background } = useSettings()
const {
  weekday,
  dates,
  dayStatus,
  dayBusy,
  lead,
  upNext,
  nextSoon,
  district,
  nightUnlit,
  strip,
  elapsedShare,
} = useHomeDeckContext()
</script>
