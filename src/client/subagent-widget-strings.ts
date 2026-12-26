import type { Language } from '../preset-contract.ts'
import { pickStrings } from './helpers.ts'

export interface SubagentWidgetStrings {
  title: string
  running: string
  ended: string
  unknown: string
  count: (running: number, total: number) => string
  more: (count: number) => string
  detailsUnavailable: string
  agyDetailsHidden: string
  /** Closed turns and steps of the child run, mirroring the composer footer. */
  turnsAndSteps: (turns: number, steps: number) => string
  unknownHint: string
}

const zh: SubagentWidgetStrings = {
  title: '子智能体',
  running: '运行中',
  ended: '已结束',
  unknown: '未知',
  count: (running, total) => `${running} 运行中 · ${total} 总计`,
  more: count => `+${count} 更多`,
  detailsUnavailable: '当前宿主无法打开子会话详情',
  agyDetailsHidden: '外部任务页签已隐藏',
  turnsAndSteps: (turns, steps) => `${turns} 轮 ${steps} 步`,
  unknownHint: '暂时无法确认状态',
}

const en: SubagentWidgetStrings = {
  title: 'Subagents',
  running: 'Running',
  ended: 'Ended',
  unknown: 'Unknown',
  count: (running, total) => `${running} running · ${total} total`,
  more: count => `+${count} more`,
  detailsUnavailable: 'This host cannot open subagent details',
  agyDetailsHidden: 'The external tasks tab is hidden',
  turnsAndSteps: (turns, steps) => `${turns} turns · ${steps} steps`,
  unknownHint: 'Status is temporarily unavailable',
}

const ru: SubagentWidgetStrings = {
  title: 'Суб-агенты',
  running: 'Выполняется',
  ended: 'Завершён',
  unknown: 'Неизвестно',
  count: (running, total) => `${running} выполняется · ${total} всего`,
  more: count => `Ещё ${count}`,
  detailsUnavailable: 'Этот хост не может открыть детали суб-агента',
  agyDetailsHidden: 'Вкладка внешних задач скрыта',
  turnsAndSteps: (turns, steps) => `${turns} кругов · ${steps} шагов`,
  unknownHint: 'Статус временно недоступен',
}

const es: SubagentWidgetStrings = {
  title: 'Subagentes',
  running: 'En ejecución',
  ended: 'Finalizado',
  unknown: 'Desconocido',
  count: (running, total) => `${running} en ejecución · ${total} en total`,
  more: count => `+${count} más`,
  detailsUnavailable: 'Este host no puede abrir los detalles del subagente',
  agyDetailsHidden: 'La pestaña de tareas externas está oculta',
  turnsAndSteps: (turns, steps) => `${turns} turnos · ${steps} pasos`,
  unknownHint: 'El estado no está disponible temporalmente',
}

const tables: Record<Language, SubagentWidgetStrings> = { zh, en, ru, es }

export function subagentWidgetStringsFor(language: Language): SubagentWidgetStrings {
  return pickStrings(tables, language)
}
