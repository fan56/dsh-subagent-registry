import type { Language } from '../preset-contract.ts'

export interface SubagentWidgetStrings {
  title: string
  running: string
  ended: string
  unknown: string
  count: (running: number, total: number) => string
  more: (count: number) => string
  detailsUnavailable: string
  agyDetailsHidden: string
  updatedAgo: (duration: string) => string
  endedAgo: (duration: string) => string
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
  updatedAgo: duration => `${duration}前更新`,
  endedAgo: duration => `${duration}前结束`,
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
  updatedAgo: duration => `Updated ${duration} ago`,
  endedAgo: duration => `Ended ${duration} ago`,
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
  updatedAgo: duration => `Обновлено ${duration} назад`,
  endedAgo: duration => `Завершено ${duration} назад`,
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
  updatedAgo: duration => `Actualizado hace ${duration}`,
  endedAgo: duration => `Finalizado hace ${duration}`,
  unknownHint: 'El estado no está disponible temporalmente',
}

export function subagentWidgetStringsFor(language: Language): SubagentWidgetStrings {
  switch (language) {
    case 'en': return en
    case 'ru': return ru
    case 'es': return es
    case 'zh': return zh
  }
}
