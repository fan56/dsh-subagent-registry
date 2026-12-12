import type { PresetKey } from '../preset-contract.ts'
import type { Language } from '../preset-contract.ts'

export type { Language }
export const LANGUAGES: readonly Language[] = ['zh', 'en', 'ru', 'es']

export type FieldKey = PresetKey | 'body' | 'source'

/**
 * Per-language UI strings for the presets page. Pure literals are string
 * properties; strings that interpolate runtime values (entry ids, model names,
 * counts) are functions taking those values.
 */
export interface Strings {
  titles: Record<'create' | 'copy' | 'edit' | 'repair', string>
  labels: Record<FieldKey, string>
  backToList: string
  agentsTitle: string
  copiedFrom: (id: string) => string
  refreshing: string
  refresh: string
  createAgent: string
  directory: (path: string) => string
  directoryHint: string
  errorActionIncomplete: string
  errorReadFailed: string
  checkField: (label: string) => string
  goToRepair: string
  loadingPresets: string
  refreshFailed: (hasList: boolean) => string
  emptyTitle: string
  emptyHint: string
  inheritDefault: string
  inheritDefaultRoute: (route: string) => string
  inheritDefaultWithNote: (note: string) => string
  thinkingHint: string
  thinkingHintEfforts: (efforts: string) => string
  thinkingInheritDeployment: string
  thinkingUnlisted: (id: string) => string
  thinkingUnsupportedOption: string
  thinkingUnsupportedValue: (id: string) => string
  thinkingUnsupportedHint: (model: string) => string
  thinkingLoading: string
  thinkingFallbackHint: string
  statusBadgeError: string
  statusBadgeReady: string
  statusBadgeRaw: string
  editAria: (id: string, isError: boolean) => string
  copyAria: (id: string) => string
  deleteAria: (id: string) => string
  copyAction: string
  editAction: string
  deleteAction: string
  parseError: string
  descriptionEmpty: string
  unstructuredNotice: string
  modelRouteTitle: (value: string) => string
  modelChipLabel: string
  thinkingChipTitle: (value: string) => string
  thinkingChipLabel: string
  backgroundContinuousTitle: string
  backgroundOnceTitle: string
  backgroundContinuous: string
  backgroundForeground: string
  deepLeafTitle: string
  deepDispatchTitle: (depth: string) => string
  deepLeaf: string
  deepValue: (depth: string) => string
  roundsTitle: (rounds: string) => string
  roundsValue: (rounds: string) => string
  nameHintEditable: string
  nameHintFixed: string
  diagnosticTitle: string
  sourceHint: (id: string) => string
  displayNameHint: string
  descriptionHint: string
  customModelHint: string
  customModelPlaceholder: string
  selectFromList: string
  catalogModelHint: string
  notInCatalogGroup: string
  customInputOption: string
  customInputButton: string
  loadingCatalog: string
  catalogError: (error: string) => string
  catalogErrorHint: string
  retryCatalog: string
  catalogFailure: (name: string, message: string) => string
  bodyHint: string
  advancedTitle: string
  deepHint: string
  deepPlaceholder: string
  backgroundHint: string
  backgroundInheritOption: string
  backgroundFalseOption: string
  backgroundTrueOption: string
  maxRoundsHint: string
  maxRoundsPlaceholder: string
  saving: string
  unsavedChanges: string
  noChanges: string
  cancel: string
  savePreset: string
  deleteConfirmTitle: (id: string) => string
  displayNameConfirmTitle: string
  discardConfirmTitle: string
  closeLabel: string
  confirmDelete: string
  confirmSave: string
  discardChanges: string
  deleteConfirmText: (id: string) => string
  displayNameConfirmText: string
  discardRefreshText: string
  discardRepairText: string
  discardListText: string
  confirmTarget: (id: string) => string
  deletedNotice: (id: string) => string
  savedNotice: (id: string) => string
  switchFollow: string
  switchFollows: (value: string) => string
  switchSet: string
  switchEnable: string
  switchEnableAria: (name: string, on: boolean) => string
  switchModel: string
  switchThinking: string
  switchDispatch: string
  switchResume: string
  switchRounds: string
  switchForeground: string
  switchBackground: string
  switchResumeOn: string
  switchResumeOff: string
  switchResumeAuto: string
  switchResumeOptIn: string
  switchNoCap: string
  switchNotApplicable: string
  switchFixed: string
  switchSaving: string
  switchSaveFailed: (name: string, error: string) => string
  switchUpdatedElsewhere: string
  switchInvalid: (field: string, reason: string) => string
  switchAgyBusy: string
  switchResumeBgHint: string
  switchBrokenHint: string
  switchEffortUnsupported: (model: string) => string
  switchEffectiveHint: string
  switchOverrideTitle: string
  switchOverrideHint: (follow: string) => string
  copyOverrideNoteTitle: string
  copyOverrideNoteHint: string
  modelProfileNoteTitle: string
  modelProfileNoteHint: string
  copyProfileNoteTitle: string
  copyProfileNoteHint: string
}

const zh: Strings = {
  titles: { create: '新建子智能体', copy: '复制子智能体', edit: '编辑子智能体', repair: '原文修复' },
  labels: { name: '内部名称', display_name: '显示名', description: '职责描述', model: '模型', thinking: '思考强度', deep: '深度', background: '后台运行', maxRounds: '轮数上限', body: '系统提示词', source: '完整 Markdown 原文' },
  backToList: '返回列表',
  agentsTitle: '子智能体',
  copiedFrom: id => `复制自 ${id}.md，保存为新文件。`,
  refreshing: '正在刷新…',
  refresh: '刷新',
  createAgent: '新建子智能体',
  directory: path => `目录：${path}`,
  directoryHint: '指向此目录的 profile 共享预设。修改将用于后续调用，已运行的任务保持原提示词。',
  errorActionIncomplete: '操作未完成',
  errorReadFailed: '读取失败',
  checkField: label => `检查${label}`,
  goToRepair: '转到原文修复',
  loadingPresets: '正在读取预设目录…',
  refreshFailed: hasList => `未能读取最新目录。请检查上方错误后刷新${hasList ? '；下方保留上次读取的列表。' : '。'}`,
  emptyTitle: '此目录暂无子智能体',
  emptyHint: '创建一个子智能体，填写它的职责和系统提示词。',
  inheritDefault: '继承默认',
  inheritDefaultRoute: route => `继承默认 (${route})`,
  inheritDefaultWithNote: note => `继承默认${note}`,
  thinkingHint: '留空继承当前部署的思考设置。',
  thinkingHintEfforts: efforts => `留空继承当前部署的思考设置。当前模型可用：${efforts}。`,
  thinkingInheritDeployment: '继承当前部署的思考设置',
  thinkingUnlisted: id => `${id} (未在列表中)`,
  thinkingUnsupportedOption: '不支持思考强度（继承/关闭）',
  thinkingUnsupportedValue: id => `${id} (该模型不支持)`,
  thinkingUnsupportedHint: model => `当前模型（${model}）不支持思考强度设置。`,
  thinkingLoading: '正在加载可用思考强度…',
  thinkingFallbackHint: '未在模型目录中找到该模型，提供标准思考强度选项。',
  statusBadgeError: '文件错误',
  statusBadgeReady: '可用',
  statusBadgeRaw: '原文编辑',
  editAria: (id, isError) => `${isError ? '修复' : '编辑'} ${id}`,
  copyAria: id => `复制 ${id}`,
  deleteAria: id => `删除 ${id}.md`,
  copyAction: '复制',
  editAction: '编辑',
  deleteAction: '删除',
  parseError: '配置解析异常',
  descriptionEmpty: '未填写职责描述',
  unstructuredNotice: '此文件需要通过原文编辑保留结构。',
  modelRouteTitle: value => `模型路由：${value}`,
  modelChipLabel: '模型：',
  thinkingChipTitle: value => `思考强度：${value}`,
  thinkingChipLabel: '思考强度：',
  backgroundContinuousTitle: '后台可持续会话',
  backgroundOnceTitle: '前台一次性运行',
  backgroundContinuous: '后台可持续',
  backgroundForeground: '前台运行',
  deepLeafTitle: '叶子节点：禁止派发子代理',
  deepDispatchTitle: depth => `派发深度：${depth}`,
  deepLeaf: '叶子(禁派发)',
  deepValue: depth => `深度：${depth}`,
  roundsTitle: rounds => `单次会话轮数上限：${rounds} 轮`,
  roundsValue: rounds => `上限 ${rounds} 轮`,
  nameHintEditable: '新文件名等于内部名称；使用安全且唯一的名称。',
  nameHintFixed: '内部名称固定为当前文件标识，不能通过编辑或修复改名。',
  diagnosticTitle: '原文件诊断',
  sourceHint: id => `包含 frontmatter 和系统提示词。将 name 纠正为 ${id}；保存时按同一规则校验。`,
  displayNameHint: '可留空，使用内部名称作为显示标签。变更已有显示名时会提示历史任务影响。',
  descriptionHint: '一行职责描述，用于帮助选择合适的子智能体。',
  customModelHint: '填写自定义 provider/model 路由（例如 openai/gpt-6.1-sol）或留空继承默认。',
  customModelPlaceholder: '例如：openai/gpt-6.1-sol',
  selectFromList: '从列表选择',
  catalogModelHint: '从当前部署已启用的模型中选择；留空继承默认设置。',
  notInCatalogGroup: '当前设置 / 未在目录中',
  customInputOption: '自定义输入…',
  customInputButton: '自定义输入',
  loadingCatalog: '正在加载模型目录…',
  catalogError: error => `模型目录加载失败：${error}`,
  catalogErrorHint: '当前模型值仍保留，可继续使用自定义路由。',
  retryCatalog: '重试模型目录',
  catalogFailure: (name, message) => `模型目录 ${name}：${message}`,
  bodyHint: '作为系统提示词原样使用，支持 Markdown。',
  advancedTitle: '高级设置',
  deepHint: '留空沿用缺省深度 1；0 禁止此角色继续派发子代理。',
  deepPlaceholder: '继承（1）',
  backgroundHint: '留空沿用缺省前台；true 为后台可持续会话。',
  backgroundInheritOption: '继承（前台）',
  backgroundFalseOption: 'false（前台）',
  backgroundTrueOption: 'true（后台）',
  maxRoundsHint: '留空继承全局轮数上限；填写正整数。',
  maxRoundsPlaceholder: '继承全局',
  saving: '正在保存…',
  unsavedChanges: '有未保存的修改',
  noChanges: '尚未修改',
  cancel: '取消',
  savePreset: '保存预设',
  deleteConfirmTitle: id => `删除 ${id}.md？`,
  displayNameConfirmTitle: '确认显示名变更',
  discardConfirmTitle: '放弃未保存的修改？',
  closeLabel: '取消确认',
  confirmDelete: '确认删除',
  confirmSave: '确认并保存',
  discardChanges: '放弃修改',
  deleteConfirmText: id => `将删除 ${id}.md。所有指向此目录的 profile 都将失去此预设；删除后无法从本页恢复。`,
  displayNameConfirmText: '显示名新增、清除或变更会改变查找历史任务时使用的显示标签。旧任务可能无法再按 name 续跑或追问，历史记录不会迁移。',
  discardRefreshText: '刷新将丢弃当前输入并重新读取目录。',
  discardRepairText: '将丢弃当前表单输入，并打开读取时的完整原文。',
  discardListText: '返回列表将丢弃当前输入。',
  confirmTarget: id => `目标：${id}.md`,
  deletedNotice: id => `已删除 ${id}.md`,
  savedNotice: id => `已保存 ${id}.md`,
  switchFollow: '跟随',
  switchFollows: value => `跟随 · ${value}`,
  switchSet: '已指定',
  switchEnable: '启用',
  switchEnableAria: (name, on) => `${on ? '停用' : '启用'} ${name}`,
  switchModel: '模型',
  switchThinking: '思考档位',
  switchDispatch: '运行方式',
  switchResume: '断点续跑',
  switchRounds: '轮次上限',
  switchForeground: '前台',
  switchBackground: '后台',
  switchResumeOn: '开',
  switchResumeOff: '关',
  switchResumeAuto: '自动',
  switchResumeOptIn: '仅显式 resume',
  switchNoCap: '不限',
  switchNotApplicable: '不适用',
  switchFixed: '固定',
  switchSaving: '保存中…',
  switchSaveFailed: (name, error) => `保存 ${name} 的开关失败：${error}`,
  switchUpdatedElsewhere: '另一方已更新',
  switchInvalid: (field, reason) => `${field} 无效：${reason}`,
  switchAgyBusy: 'agy 有任务在运行，先停止再关闭',
  switchResumeBgHint: '后台运行不支持续跑',
  switchBrokenHint: '文件解析失败，只能切换启用',
  switchEffortUnsupported: model => `${model} 不支持思考档位`,
  switchEffectiveHint: '生效值按服务进程工作目录计算',
  switchOverrideTitle: '行内开关覆盖生效中',
  switchOverrideHint: follow => `运行时以卡片行内开关为准，此处编辑的是 .md 回退值；要让这里的修改生效，请先保存修改，再回列表页把对应行内开关改回「${follow}」。`,
  copyOverrideNoteTitle: '源 agent 的行内开关不随复制',
  copyOverrideNoteHint: '以下行内开关仅作用于源 agent；副本的 .md 只含表单中的回退值，如需相同覆盖请保存后在副本卡片上单独设置。',
  modelProfileNoteTitle: '模型 profile 覆盖生效中',
  modelProfileNoteHint: '该值来自工作区 .dsh-profile 钉住的 profile；行内开关仍优先于它，此处编辑的是 .md 回退值。',
  copyProfileNoteTitle: '源 agent 的模型 profile 钉住不随复制',
  copyProfileNoteHint: '以下 profile 值只描述源 agent 的运行状态；副本使用新名字，不会带上源 agent 的 .dsh-profile 钉住。此表单编辑的只是副本 .md 的回退值。',
}

// Russian wording reused verbatim from the approved i18n/ru branch.
const ru: Strings = {
  titles: { create: 'Новый суб-агент', copy: 'Копировать суб-агента', edit: 'Редактировать суб-агента', repair: 'Ремонт исходника' },
  labels: { name: 'Внутреннее имя', display_name: 'Отображаемое имя', description: 'Описание обязанностей', model: 'Модель', thinking: 'Уровень thinking', deep: 'Глубина', background: 'Фоновый запуск', maxRounds: 'Лимит раундов', body: 'Системная подсказка', source: 'Полный исходный Markdown' },
  backToList: 'К списку',
  agentsTitle: 'Суб-агенты',
  copiedFrom: id => `Скопировано из ${id}.md — сохраняется как новый файл.`,
  refreshing: 'Обновление…',
  refresh: 'Обновить',
  createAgent: 'Новый суб-агент',
  directory: path => `Каталог: ${path}`,
  directoryHint: 'Профили, указывающие на этот каталог, разделяют пресеты. Изменения будут применяться к последующим вызовам; уже запущенные задачи сохраняют исходную подсказку.',
  errorActionIncomplete: 'Операция не завершена',
  errorReadFailed: 'Ошибка чтения',
  checkField: label => `Проверить ${label}`,
  goToRepair: 'Перейти к ремонту исходника',
  loadingPresets: 'Чтение каталога пресетов…',
  refreshFailed: hasList => `Не удалось прочитать актуальный каталог; проверьте ошибку выше и обновите${hasList ? '; ниже сохранён список прошлого чтения.' : '.'}`,
  emptyTitle: 'В этом каталоге пока нет суб-агентов',
  emptyHint: 'Создайте суб-агента и укажите его обязанности и системную подсказку.',
  inheritDefault: 'Наследовать по умолчанию',
  inheritDefaultRoute: route => `Наследовать (${route})`,
  inheritDefaultWithNote: note => `Наследовать по умолчанию${note}`,
  thinkingHint: 'Оставьте пустым, чтобы унаследовать настройки thinking текущего развёртывания.',
  thinkingHintEfforts: efforts => `Оставьте пустым, чтобы унаследовать настройки thinking текущего развёртывания. Доступно для текущей модели: ${efforts}.`,
  thinkingInheritDeployment: 'Наследовать настройки thinking текущего развёртывания',
  thinkingUnlisted: id => `${id} (нет в списке)`,
  thinkingUnsupportedOption: 'Не поддерживает уровни thinking (наследование/выкл.)',
  thinkingUnsupportedValue: id => `${id} (модель не поддерживает)`,
  thinkingUnsupportedHint: model => `Модель (${model}) не поддерживает настройку уровней thinking.`,
  thinkingLoading: 'Загрузка доступных уровней thinking…',
  thinkingFallbackHint: 'Модель не найдена в каталоге моделей; предлагаются стандартные уровни thinking.',
  statusBadgeError: 'Ошибка файла',
  statusBadgeReady: 'Готов',
  statusBadgeRaw: 'Редактирование исходника',
  editAria: (id, isError) => `${isError ? 'Ремонт' : 'Редактировать'} ${id}`,
  copyAria: id => `Копировать ${id}`,
  deleteAria: id => `Удалить ${id}.md`,
  copyAction: 'Копировать',
  editAction: 'Редактировать',
  deleteAction: 'Удалить',
  parseError: 'Ошибка разбора конфигурации',
  descriptionEmpty: 'Описание не указано',
  unstructuredNotice: 'Чтобы сохранить структуру, этот файл нужно редактировать как исходник.',
  modelRouteTitle: value => `Маршрут модели: ${value}`,
  modelChipLabel: 'Модель: ',
  thinkingChipTitle: value => `Уровень thinking: ${value}`,
  thinkingChipLabel: 'Thinking: ',
  backgroundContinuousTitle: 'Непрерывная фоновая сессия',
  backgroundOnceTitle: 'Разовый запуск на переднем плане',
  backgroundContinuous: 'Фон, непрерывный',
  backgroundForeground: 'Передний план',
  deepLeafTitle: 'Листовой узел: запуск суб-агентов запрещён',
  deepDispatchTitle: depth => `Глубина запуска: ${depth}`,
  deepLeaf: 'Лист (без запуска)',
  deepValue: depth => `Глубина: ${depth}`,
  roundsTitle: rounds => `Лимит раундов одной сессии: ${rounds}`,
  roundsValue: rounds => `Лимит: ${rounds}`,
  nameHintEditable: 'Новое имя файла равно внутреннему имени; используйте безопасное уникальное имя.',
  nameHintFixed: 'Внутреннее имя закреплено за идентификатором текущего файла; переименовать его редактированием или ремонтом нельзя.',
  diagnosticTitle: 'Диагностика исходного файла',
  sourceHint: id => `Содержит frontmatter и системную подсказку. name исправляется на ${id}; при сохранении проверка по тем же правилам.`,
  displayNameHint: 'Можно оставить пустым — в качестве метки используется внутреннее имя. При изменении существующего отображаемого имени появится предупреждение о влиянии на исторические задачи.',
  descriptionHint: 'Однострочное описание обязанностей, помогающее выбрать подходящего суб-агента.',
  customModelHint: 'Укажите собственный маршрут provider/model (например, openai/gpt-6.1-sol) или оставьте пустым, чтобы наследовать по умолчанию.',
  customModelPlaceholder: 'Например: openai/gpt-6.1-sol',
  selectFromList: 'Выбрать из списка',
  catalogModelHint: 'Выберите модель, включённую в текущем развёртывании; оставьте пустым, чтобы унаследовать значение по умолчанию.',
  notInCatalogGroup: 'Текущая настройка / нет в каталоге',
  customInputOption: 'Свой вариант…',
  customInputButton: 'Свой вариант',
  loadingCatalog: 'Загрузка каталога моделей…',
  catalogError: error => `Не удалось загрузить каталог моделей: ${error}`,
  catalogErrorHint: 'Текущее значение модели сохранено; можно продолжать использовать собственный маршрут.',
  retryCatalog: 'Повторить загрузку каталога',
  catalogFailure: (name, message) => `Каталог моделей ${name}: ${message}`,
  bodyHint: 'Используется дословно как системная подсказка; поддерживается Markdown.',
  advancedTitle: 'Дополнительные настройки',
  deepHint: 'Оставьте пустым, чтобы применить глубину по умолчанию 1; 0 запрещает этому агенту запускать суб-агентов.',
  deepPlaceholder: 'Наследовать (1)',
  backgroundHint: 'Оставьте пустым, чтобы применить передний план по умолчанию; true = непрерывная фоновая сессия.',
  backgroundInheritOption: 'Наследовать (передний план)',
  backgroundFalseOption: 'false (передний план)',
  backgroundTrueOption: 'true (фон)',
  maxRoundsHint: 'Оставьте пустым, чтобы унаследовать глобальный лимит раундов; укажите положительное целое.',
  maxRoundsPlaceholder: 'Унаследовать глобальный',
  saving: 'Сохранение…',
  unsavedChanges: 'Есть несохранённые изменения',
  noChanges: 'Изменений нет',
  cancel: 'Отмена',
  savePreset: 'Сохранить пресет',
  deleteConfirmTitle: id => `Удалить ${id}.md?`,
  displayNameConfirmTitle: 'Подтвердить изменение отображаемого имени',
  discardConfirmTitle: 'Отменить несохранённые изменения?',
  closeLabel: 'Отменить подтверждение',
  confirmDelete: 'Подтвердить удаление',
  confirmSave: 'Подтвердить и сохранить',
  discardChanges: 'Отменить изменения',
  deleteConfirmText: id => `Будет удалён ${id}.md. Все профили, указывающие на этот каталог, потеряют этот пресет; после удаления восстановить со страницы нельзя.`,
  displayNameConfirmText: 'Добавление, очистка или изменение отображаемого имени влияет на метку, по которой находятся исторические задачи. Старые задачи могут перестать продолжаться или уточняться по name; история не мигрирует.',
  discardRefreshText: 'Обновление отбросит текущий ввод и перечитает каталог.',
  discardRepairText: 'Текущий ввод формы будет отброшен, откроется полный исходник, считанный при чтении.',
  discardListText: 'Возврат к списку отбросит текущий ввод.',
  confirmTarget: id => `Цель: ${id}.md`,
  deletedNotice: id => `Удалён ${id}.md`,
  savedNotice: id => `Сохранён ${id}.md`,
  // Switch keys: English placeholders pending translation (per user decision).
  switchFollow: 'Follow',
  switchFollows: value => `Follow · ${value}`,
  switchSet: 'Set',
  switchEnable: 'Enable',
  switchEnableAria: (name, on) => `${on ? 'Disable' : 'Enable'} ${name}`,
  switchModel: 'Model',
  switchThinking: 'Thinking',
  switchDispatch: 'Dispatch mode',
  switchResume: 'Resume',
  switchRounds: 'Round cap',
  switchForeground: 'Foreground',
  switchBackground: 'Background',
  switchResumeOn: 'On',
  switchResumeOff: 'Off',
  switchResumeAuto: 'Auto',
  switchResumeOptIn: 'Explicit resume only',
  switchNoCap: 'Uncapped',
  switchNotApplicable: 'Not applicable',
  switchFixed: 'Fixed',
  switchSaving: 'Saving…',
  switchSaveFailed: (name, error) => `Failed to save switches for ${name}: ${error}`,
  switchUpdatedElsewhere: 'Updated elsewhere',
  switchInvalid: (field, reason) => `Invalid ${field}: ${reason}`,
  switchAgyBusy: 'agy still has a running task; stop it before disabling.',
  switchResumeBgHint: 'Resume is not supported in background mode',
  switchBrokenHint: 'File parse failed; only the enable switch can be changed',
  switchEffortUnsupported: model => `${model} does not support thinking levels`,
  switchEffectiveHint: 'Эффективные значения вычисляются относительно рабочего каталога сервисного процесса',
  switchOverrideTitle: 'Встроенные переключатели карточки переопределяют эту форму',
  switchOverrideHint: follow => `Во время выполнения приоритет у встроенных переключателей на карточке; эта форма редактирует резервные значения .md. Чтобы изменения здесь вступили в силу, сначала сохраните их, затем верните соответствующий переключатель на карточке в списке в состояние «${follow}».`,
  copyOverrideNoteTitle: 'Переключатели карточки исходного суб-агента не копируются',
  copyOverrideNoteHint: 'Перечисленные ниже переключатели действуют только на исходного суб-агента; в .md копии попадут только резервные значения из этой формы. Чтобы задать те же переопределения, настройте их на карточке копии после сохранения.',
  modelProfileNoteTitle: 'Действует переопределение профиля модели',
  modelProfileNoteHint: 'Это значение закреплено профилем рабочей области (.dsh-profile); переключатели карточки всё равно приоритетнее, а эта форма редактирует резервные значения .md.',
  copyProfileNoteTitle: 'Привязка модели profile исходного агента не копируется',
  copyProfileNoteHint: 'Приведённые ниже значения profile описывают только состояние исходного агента; копия получает новое имя и не наследует привязку .dsh-profile исходного агента. Эта форма редактирует лишь резервные значения .md копии.',
}

const en: Strings = {
  titles: { create: 'New Sub-agent', copy: 'Copy Sub-agent', edit: 'Edit Sub-agent', repair: 'Repair Source' },
  labels: { name: 'Internal Name', display_name: 'Display Name', description: 'Responsibilities', model: 'Model', thinking: 'Thinking', deep: 'Depth', background: 'Background', maxRounds: 'Max Rounds', body: 'System Prompt', source: 'Full Source Markdown' },
  backToList: 'Back to list',
  agentsTitle: 'Sub-agents',
  copiedFrom: id => `Copied from ${id}.md; saved as a new file.`,
  refreshing: 'Refreshing…',
  refresh: 'Refresh',
  createAgent: 'New Sub-agent',
  directory: path => `Directory: ${path}`,
  directoryHint: 'Profiles pointing at this directory share presets. Changes apply to future calls; already-running tasks keep their original prompt.',
  errorActionIncomplete: 'Operation not completed',
  errorReadFailed: 'Read failed',
  checkField: label => `Check ${label}`,
  goToRepair: 'Go to source repair',
  loadingPresets: 'Reading preset directory…',
  refreshFailed: hasList => `Failed to read the latest catalog. Check the error above and refresh${hasList ? '; the previous list is kept below.' : '.'}`,
  emptyTitle: 'No sub-agents in this directory yet',
  emptyHint: 'Create a sub-agent and fill in its responsibilities and system prompt.',
  inheritDefault: 'Inherit default',
  inheritDefaultRoute: route => `Inherit default (${route})`,
  inheritDefaultWithNote: note => `Inherit default${note}`,
  thinkingHint: "Leave empty to inherit the deployment's thinking settings.",
  thinkingHintEfforts: efforts => `Leave empty to inherit the deployment's thinking settings. Available for the current model: ${efforts}.`,
  thinkingInheritDeployment: "Inherit the deployment's thinking settings",
  thinkingUnlisted: id => `${id} (not listed)`,
  thinkingUnsupportedOption: 'No thinking levels supported (inherit/off)',
  thinkingUnsupportedValue: id => `${id} (unsupported by this model)`,
  thinkingUnsupportedHint: model => `The current model (${model}) does not support thinking settings.`,
  thinkingLoading: 'Loading available thinking levels…',
  thinkingFallbackHint: 'Model not found in the catalog; standard thinking levels are offered.',
  statusBadgeError: 'File error',
  statusBadgeReady: 'Ready',
  statusBadgeRaw: 'Raw source edit',
  editAria: (id, isError) => `${isError ? 'Repair' : 'Edit'} ${id}`,
  copyAria: id => `Copy ${id}`,
  deleteAria: id => `Delete ${id}.md`,
  copyAction: 'Copy',
  editAction: 'Edit',
  deleteAction: 'Delete',
  parseError: 'Configuration parse error',
  descriptionEmpty: 'No responsibilities provided',
  unstructuredNotice: 'This file must be edited as raw source to preserve its structure.',
  modelRouteTitle: value => `Model route: ${value}`,
  modelChipLabel: 'Model: ',
  thinkingChipTitle: value => `Thinking: ${value}`,
  thinkingChipLabel: 'Thinking: ',
  backgroundContinuousTitle: 'Continuous background session',
  backgroundOnceTitle: 'One-shot foreground run',
  backgroundContinuous: 'Background, continuous',
  backgroundForeground: 'Foreground',
  deepLeafTitle: 'Leaf node: dispatching sub-agents is forbidden',
  deepDispatchTitle: depth => `Dispatch depth: ${depth}`,
  deepLeaf: 'Leaf (no dispatch)',
  deepValue: depth => `Depth: ${depth}`,
  roundsTitle: rounds => `Max rounds per session: ${rounds}`,
  roundsValue: rounds => `Limit: ${rounds}`,
  nameHintEditable: 'The new file name equals the internal name; use a safe, unique name.',
  nameHintFixed: 'The internal name is fixed to the current file identifier and cannot be renamed by editing or repair.',
  diagnosticTitle: 'Original file diagnostics',
  sourceHint: id => `Contains frontmatter and the system prompt. name is corrected to ${id}; saving validates by the same rule.`,
  displayNameHint: 'Can be left empty to use the internal name as the display label. Changing an existing display name warns about the impact on historical tasks.',
  descriptionHint: 'A one-line description of responsibilities used to help pick a suitable sub-agent.',
  customModelHint: 'Enter a custom provider/model route (for example openai/gpt-6.1-sol) or leave empty to inherit the default.',
  customModelPlaceholder: 'For example: openai/gpt-6.1-sol',
  selectFromList: 'Select from list',
  catalogModelHint: 'Choose from models enabled in the current deployment; leave empty to inherit the default.',
  notInCatalogGroup: 'Current setting / not in catalog',
  customInputOption: 'Custom input…',
  customInputButton: 'Custom input',
  loadingCatalog: 'Loading model catalog…',
  catalogError: error => `Failed to load the model catalog: ${error}`,
  catalogErrorHint: 'The current model value is kept; a custom route can still be used.',
  retryCatalog: 'Retry catalog load',
  catalogFailure: (name, message) => `Model catalog ${name}: ${message}`,
  bodyHint: 'Used verbatim as the system prompt; Markdown is supported.',
  advancedTitle: 'Advanced settings',
  deepHint: 'Leave empty to keep the default depth 1; 0 forbids this agent from dispatching sub-agents.',
  deepPlaceholder: 'Inherit (1)',
  backgroundHint: 'Leave empty to keep the default foreground; true means a continuous background session.',
  backgroundInheritOption: 'Inherit (foreground)',
  backgroundFalseOption: 'false (foreground)',
  backgroundTrueOption: 'true (background)',
  maxRoundsHint: 'Leave empty to inherit the global round limit; enter a positive integer.',
  maxRoundsPlaceholder: 'Inherit global',
  saving: 'Saving…',
  unsavedChanges: 'Unsaved changes',
  noChanges: 'No changes',
  cancel: 'Cancel',
  savePreset: 'Save preset',
  deleteConfirmTitle: id => `Delete ${id}.md?`,
  displayNameConfirmTitle: 'Confirm display name change',
  discardConfirmTitle: 'Discard unsaved changes?',
  closeLabel: 'Cancel confirmation',
  confirmDelete: 'Confirm delete',
  confirmSave: 'Confirm and save',
  discardChanges: 'Discard changes',
  deleteConfirmText: id => `${id}.md will be deleted. Every profile pointing at this directory loses this preset; it cannot be restored from this page after deletion.`,
  displayNameConfirmText: 'Adding, clearing or changing the display name changes the label used to find historical tasks. Old tasks may no longer be continued or followed up by name; history is not migrated.',
  discardRefreshText: 'Refreshing discards the current input and re-reads the directory.',
  discardRepairText: 'The current form input will be discarded and the full source read at load time will open.',
  discardListText: 'Returning to the list discards the current input.',
  confirmTarget: id => `Target: ${id}.md`,
  deletedNotice: id => `Deleted ${id}.md`,
  savedNotice: id => `Saved ${id}.md`,
  switchFollow: 'Follow',
  switchFollows: value => `Follow · ${value}`,
  switchSet: 'Set',
  switchEnable: 'Enable',
  switchEnableAria: (name, on) => `${on ? 'Disable' : 'Enable'} ${name}`,
  switchModel: 'Model',
  switchThinking: 'Thinking',
  switchDispatch: 'Dispatch mode',
  switchResume: 'Resume',
  switchRounds: 'Round cap',
  switchForeground: 'Foreground',
  switchBackground: 'Background',
  switchResumeOn: 'On',
  switchResumeOff: 'Off',
  switchResumeAuto: 'Auto',
  switchResumeOptIn: 'Explicit resume only',
  switchNoCap: 'Uncapped',
  switchNotApplicable: 'Not applicable',
  switchFixed: 'Fixed',
  switchSaving: 'Saving…',
  switchSaveFailed: (name, error) => `Failed to save switches for ${name}: ${error}`,
  switchUpdatedElsewhere: 'Updated elsewhere',
  switchInvalid: (field, reason) => `Invalid ${field}: ${reason}`,
  switchAgyBusy: 'agy still has a running task; stop it before disabling.',
  switchResumeBgHint: 'Resume is not supported in background mode',
  switchBrokenHint: 'File parse failed; only the enable switch can be changed',
  switchEffortUnsupported: model => `${model} does not support thinking levels`,
  switchEffectiveHint: 'Effective values are computed relative to the service process working directory',
  switchOverrideTitle: 'Inline switches are overriding this form',
  switchOverrideHint: follow => `Inline switches on the card win at runtime; this form edits the .md fallback values. To make changes here effective, save them first, then set the matching inline switch back to "${follow}" on the card in the list view.`,
  copyOverrideNoteTitle: 'Inline switches on the source agent are not copied',
  copyOverrideNoteHint: "The inline switches below apply only to the source agent; the copy's .md carries only the fallback values from this form. To apply the same overrides, set them on the copy's card after saving.",
  modelProfileNoteTitle: 'A model profile override is active',
  modelProfileNoteHint: 'This value comes from the profile pinned by the workspace .dsh-profile file; card switches still take precedence, and this form edits the .md fallback values.',
  copyProfileNoteTitle: "The source agent's model profile pin is not copied",
  copyProfileNoteHint: "The profile values below only describe the source agent's runtime state; the copy gets a new name and does not inherit the source's .dsh-profile pin. This form edits only the copy's .md fallback values.",
}

const es: Strings = {
  titles: { create: 'Nuevo subagente', copy: 'Copiar subagente', edit: 'Editar subagente', repair: 'Reparar fuente' },
  labels: { name: 'Nombre interno', display_name: 'Nombre visible', description: 'Funciones', model: 'Modelo', thinking: 'Razonamiento', deep: 'Profundidad', background: 'Segundo plano', maxRounds: 'Límite de rondas', body: 'Prompt de sistema', source: 'Markdown fuente completo' },
  backToList: 'Volver a la lista',
  agentsTitle: 'Subagentes',
  copiedFrom: id => `Copiado de ${id}.md; se guardará como un archivo nuevo.`,
  refreshing: 'Actualizando…',
  refresh: 'Actualizar',
  createAgent: 'Nuevo subagente',
  directory: path => `Directorio: ${path}`,
  directoryHint: 'Los perfiles que apuntan a este directorio comparten los preajustes. Los cambios se aplican a las próximas llamadas; las tareas que ya están en marcha conservan su prompt original.',
  errorActionIncomplete: 'La operación no se ha completado',
  errorReadFailed: 'Error de lectura',
  checkField: label => `Revisar ${label}`,
  goToRepair: 'Ir a reparar la fuente',
  loadingPresets: 'Leyendo el directorio de preajustes…',
  refreshFailed: hasList => `No se ha podido leer el catálogo más reciente. Revisa el error de arriba y vuelve a actualizar${hasList ? '; debajo se mantiene la lista anterior.' : '.'}`,
  emptyTitle: 'Todavía no hay subagentes en este directorio',
  emptyHint: 'Crea un subagente y rellena sus funciones y su prompt de sistema.',
  inheritDefault: 'Heredar el predeterminado',
  inheritDefaultRoute: route => `Heredar el predeterminado (${route})`,
  inheritDefaultWithNote: note => `Heredar el predeterminado${note}`,
  thinkingHint: 'Déjalo vacío para heredar los ajustes de razonamiento del despliegue.',
  thinkingHintEfforts: efforts => `Déjalo vacío para heredar los ajustes de razonamiento del despliegue. Disponibles para el modelo actual: ${efforts}.`,
  thinkingInheritDeployment: 'Heredar los ajustes de razonamiento del despliegue',
  thinkingUnlisted: id => `${id} (no está en la lista)`,
  thinkingUnsupportedOption: 'No admite niveles de razonamiento (heredar/desactivado)',
  thinkingUnsupportedValue: id => `${id} (este modelo no lo admite)`,
  thinkingUnsupportedHint: model => `El modelo actual (${model}) no admite ajustes de razonamiento.`,
  thinkingLoading: 'Cargando los niveles de razonamiento disponibles…',
  thinkingFallbackHint: 'El modelo no está en el catálogo; se ofrecen los niveles de razonamiento estándar.',
  statusBadgeError: 'Error en el archivo',
  statusBadgeReady: 'Listo',
  statusBadgeRaw: 'Edición de la fuente',
  editAria: (id, isError) => `${isError ? 'Reparar' : 'Editar'} ${id}`,
  copyAria: id => `Copiar ${id}`,
  deleteAria: id => `Eliminar ${id}.md`,
  copyAction: 'Copiar',
  editAction: 'Editar',
  deleteAction: 'Eliminar',
  parseError: 'Error al analizar la configuración',
  descriptionEmpty: 'Sin funciones indicadas',
  unstructuredNotice: 'Este archivo debe editarse como fuente para conservar su estructura.',
  modelRouteTitle: value => `Ruta del modelo: ${value}`,
  modelChipLabel: 'Modelo: ',
  thinkingChipTitle: value => `Razonamiento: ${value}`,
  thinkingChipLabel: 'Razonamiento: ',
  backgroundContinuousTitle: 'Sesión continua en segundo plano',
  backgroundOnceTitle: 'Ejecución puntual en primer plano',
  backgroundContinuous: 'Segundo plano, continua',
  backgroundForeground: 'Primer plano',
  deepLeafTitle: 'Nodo hoja: no puede lanzar subagentes',
  deepDispatchTitle: depth => `Profundidad de lanzamiento: ${depth}`,
  deepLeaf: 'Hoja (sin lanzamientos)',
  deepValue: depth => `Profundidad: ${depth}`,
  roundsTitle: rounds => `Máximo de rondas por sesión: ${rounds}`,
  roundsValue: rounds => `Límite: ${rounds}`,
  nameHintEditable: 'El nombre del archivo nuevo será el nombre interno; usa un nombre seguro y único.',
  nameHintFixed: 'El nombre interno está ligado al identificador del archivo actual y no se puede cambiar al editar ni al reparar.',
  diagnosticTitle: 'Diagnóstico del archivo original',
  sourceHint: id => `Contiene el frontmatter y el prompt de sistema. name se corrige a ${id}; al guardar se valida con la misma regla.`,
  displayNameHint: 'Puedes dejarlo vacío para usar el nombre interno como etiqueta. Si cambias un nombre visible existente, se te avisará de cómo afecta a las tareas anteriores.',
  descriptionHint: 'Descripción de una línea de sus funciones, que ayuda a elegir el subagente adecuado.',
  customModelHint: 'Introduce una ruta provider/model personalizada (por ejemplo, openai/gpt-6.1-sol) o déjalo vacío para heredar el predeterminado.',
  customModelPlaceholder: 'Por ejemplo: openai/gpt-6.1-sol',
  selectFromList: 'Elegir de la lista',
  catalogModelHint: 'Elige uno de los modelos activados en el despliegue actual; déjalo vacío para heredar el predeterminado.',
  notInCatalogGroup: 'Ajuste actual / no está en el catálogo',
  customInputOption: 'Valor personalizado…',
  customInputButton: 'Valor personalizado',
  loadingCatalog: 'Cargando el catálogo de modelos…',
  catalogError: error => `No se ha podido cargar el catálogo de modelos: ${error}`,
  catalogErrorHint: 'Se conserva el valor actual del modelo; puedes seguir usando una ruta personalizada.',
  retryCatalog: 'Volver a cargar el catálogo',
  catalogFailure: (name, message) => `Catálogo de modelos ${name}: ${message}`,
  bodyHint: 'Se usa literalmente como prompt de sistema; admite Markdown.',
  advancedTitle: 'Ajustes avanzados',
  deepHint: 'Déjalo vacío para mantener la profundidad predeterminada 1; 0 impide que este agente lance subagentes.',
  deepPlaceholder: 'Heredar (1)',
  backgroundHint: 'Déjalo vacío para mantener el primer plano predeterminado; true significa una sesión continua en segundo plano.',
  backgroundInheritOption: 'Heredar (primer plano)',
  backgroundFalseOption: 'false (primer plano)',
  backgroundTrueOption: 'true (segundo plano)',
  maxRoundsHint: 'Déjalo vacío para heredar el límite global de rondas; introduce un entero positivo.',
  maxRoundsPlaceholder: 'Heredar el global',
  saving: 'Guardando…',
  unsavedChanges: 'Cambios sin guardar',
  noChanges: 'Sin cambios',
  cancel: 'Cancelar',
  savePreset: 'Guardar preajuste',
  deleteConfirmTitle: id => `¿Eliminar ${id}.md?`,
  displayNameConfirmTitle: 'Confirmar el cambio de nombre visible',
  discardConfirmTitle: '¿Descartar los cambios sin guardar?',
  closeLabel: 'Cancelar la confirmación',
  confirmDelete: 'Confirmar eliminación',
  confirmSave: 'Confirmar y guardar',
  discardChanges: 'Descartar cambios',
  deleteConfirmText: id => `Se eliminará ${id}.md. Todos los perfiles que apuntan a este directorio perderán este preajuste; una vez eliminado, no se puede restaurar desde esta página.`,
  displayNameConfirmText: 'Añadir, vaciar o cambiar el nombre visible cambia la etiqueta con la que se encuentran las tareas anteriores. Puede que las tareas antiguas ya no se puedan continuar ni recibir preguntas de seguimiento por nombre; el historial no se migra.',
  discardRefreshText: 'Al actualizar se descarta lo introducido y se vuelve a leer el directorio.',
  discardRepairText: 'Se descartará lo introducido en el formulario y se abrirá la fuente completa leída al cargar.',
  discardListText: 'Al volver a la lista se descarta lo introducido.',
  confirmTarget: id => `Destino: ${id}.md`,
  deletedNotice: id => `Se ha eliminado ${id}.md`,
  savedNotice: id => `Se ha guardado ${id}.md`,
  // Switch keys: English placeholders pending translation (per user decision).
  switchFollow: 'Follow',
  switchFollows: value => `Follow · ${value}`,
  switchSet: 'Set',
  switchEnable: 'Enable',
  switchEnableAria: (name, on) => `${on ? 'Disable' : 'Enable'} ${name}`,
  switchModel: 'Model',
  switchThinking: 'Thinking',
  switchDispatch: 'Dispatch mode',
  switchResume: 'Resume',
  switchRounds: 'Round cap',
  switchForeground: 'Foreground',
  switchBackground: 'Background',
  switchResumeOn: 'On',
  switchResumeOff: 'Off',
  switchResumeAuto: 'Auto',
  switchResumeOptIn: 'Explicit resume only',
  switchNoCap: 'Uncapped',
  switchNotApplicable: 'Not applicable',
  switchFixed: 'Fixed',
  switchSaving: 'Saving…',
  switchSaveFailed: (name, error) => `Failed to save switches for ${name}: ${error}`,
  switchUpdatedElsewhere: 'Updated elsewhere',
  switchInvalid: (field, reason) => `Invalid ${field}: ${reason}`,
  switchAgyBusy: 'agy still has a running task; stop it before disabling.',
  switchResumeBgHint: 'Resume is not supported in background mode',
  switchBrokenHint: 'File parse failed; only the enable switch can be changed',
  switchEffortUnsupported: model => `${model} does not support thinking levels`,
  switchEffectiveHint: 'Effective values are computed relative to the service process working directory',
  switchOverrideTitle: 'Inline switches are overriding this form',
  switchOverrideHint: follow => `Inline switches on the card win at runtime; this form edits the .md fallback values. To make changes here effective, save them first, then set the matching inline switch back to "${follow}" on the card in the list view.`,
  copyOverrideNoteTitle: 'Los interruptores del agente origen no se copian',
  copyOverrideNoteHint: 'Los interruptores indicados a continuación se aplican solo al agente origen; el .md de la copia lleva únicamente los valores de respaldo de este formulario. Para aplicar las mismas anulaciones, configúralas en la tarjeta de la copia después de guardar.',
  modelProfileNoteTitle: 'Hay una anulación de perfil de modelo activa',
  modelProfileNoteHint: 'Este valor viene del perfil fijado por el archivo .dsh-profile del espacio de trabajo; los interruptores de la tarjeta siguen teniendo prioridad y este formulario edita los valores de respaldo del .md.',
  copyProfileNoteTitle: 'La fijación de perfil de modelo del agente original no se copia',
  copyProfileNoteHint: 'Los valores de perfil de abajo solo describen el estado de ejecución del agente original; la copia recibe un nombre nuevo y no hereda la fijación .dsh-profile del original. Este formulario edita únicamente los valores de respaldo del .md de la copia.',
}

const tables: Record<Language, Strings> = { zh, en, ru, es }

/** Unknown or missing languages fall back to the Chinese defaults. */
export function stringsFor(lang: Language | undefined): Strings {
  return lang && (LANGUAGES as readonly string[]).includes(lang) ? tables[lang] : tables.zh
}

/** Per-language UI strings for the external-task tab and its panel. */
export interface AgyStrings {
  tabPresets: string
  tabAgy: string
  title: string
  description: string
  refresh: string
  refreshing: string
  emptyTitle: string
  emptyHint: string
  tokens: string
  toolCalls: string
  model: string
  thinking: string
  elapsed: string
  defaultValue: string
  fallback: string
  viewResult: string
  viewDetails: string
  collapse: string
  shownAfterSettlement: string
  noSettlementDetails: string
  unknownClosed: string
  unknownOutsideHistory: string
  stop: string
  stopping: string
  stopAria: (label: string) => string
  outcome: Record<'running' | 'completed' | 'failed' | 'cancelled' | 'unknown', string>
  justNow: string
  agoMinutes: (count: number) => string
  agoHours: (count: number) => string
  agoDays: (count: number) => string
  stopAccepted: (label: string) => string
  stopFailed: (label: string, error: string) => string
  settlementFailed: (error: string) => string
}

const agyZh: AgyStrings = {
  tabPresets: '子智能体',
  tabAgy: '外部任务',
  title: '外部任务',
  description: '当前会话的外部成员；状态由目录与父会话结算消息推断，停止直接作用于外部进程。',
  refresh: '刷新',
  refreshing: '刷新中…',
  emptyTitle: '当前会话没有 agy 外部任务',
  emptyHint: '调用 agy 后这里会出现对应的一行。',
  tokens: 'tokens 总数',
  toolCalls: '工具调用',
  model: '模型',
  thinking: '档位',
  elapsed: '耗时',
  defaultValue: '缺省',
  fallback: '—',
  viewResult: '查看结果',
  viewDetails: '查看详情',
  collapse: '收起',
  shownAfterSettlement: '结算后显示',
  noSettlementDetails: '无详情内容',
  unknownClosed: '未收到结算，父会话可能已关闭。',
  unknownOutsideHistory: '结算记录不在已加载的历史里，状态未知。',
  stop: '停止',
  stopping: '停止中…',
  stopAria: label => `停止 ${label}`,
  outcome: { running: '运行中', completed: '已完成', failed: '失败', cancelled: '已取消', unknown: '状态未知' },
  justNow: '刚刚创建',
  agoMinutes: count => `${count} 分钟前创建`,
  agoHours: count => `${count} 小时前创建`,
  agoDays: count => `${count} 天前创建`,
  stopAccepted: label => `已向 ${label} 发送停止信号。`,
  stopFailed: (label, error) => `停止 ${label} 失败：${error || '未知错误'}`,
  settlementFailed: error => `结算消息读取失败：${error}`,
}

const agyEn: AgyStrings = {
  tabPresets: 'Subagents',
  tabAgy: 'External tasks',
  title: 'External tasks',
  description: 'External members of the current Session; status is inferred from the catalog and parent settlement notices, and stop reaches the external process.',
  refresh: 'Refresh',
  refreshing: 'Refreshing…',
  emptyTitle: 'No agy external tasks in this Session',
  emptyHint: 'A row appears here after you dispatch agy.',
  tokens: 'Tokens',
  toolCalls: 'Tool calls',
  model: 'Model',
  thinking: 'Thinking',
  elapsed: 'Elapsed',
  defaultValue: 'Default',
  fallback: '—',
  viewResult: 'View result',
  viewDetails: 'View details',
  collapse: 'Collapse',
  shownAfterSettlement: 'Shown after settlement',
  noSettlementDetails: 'No settlement details',
  unknownClosed: 'No settlement was received; the parent Session may be closed.',
  unknownOutsideHistory: 'The settlement is outside the loaded history, so the status is unknown.',
  stop: 'Stop',
  stopping: 'Stopping…',
  stopAria: label => `Stop ${label}`,
  outcome: { running: 'Running', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled', unknown: 'Status unknown' },
  justNow: 'Created just now',
  agoMinutes: count => `Created ${count} min ago`,
  agoHours: count => `Created ${count} h ago`,
  agoDays: count => `Created ${count} d ago`,
  stopAccepted: label => `Stop signal sent to ${label}.`,
  stopFailed: (label, error) => `Failed to stop ${label}: ${error || 'unknown error'}`,
  settlementFailed: error => `Could not read settlement notices: ${error}`,
}

/** New ru/es entries intentionally use English placeholders until translated. */
const agyRu: AgyStrings = { ...agyEn }
const agyEs: AgyStrings = { ...agyEn }
const agyTables: Record<Language, AgyStrings> = { zh: agyZh, en: agyEn, ru: agyRu, es: agyEs }

/** Unknown or missing languages fall back to Chinese; ru/es use their English placeholder tables. */
export function agyStringsFor(lang: Language | undefined): AgyStrings {
  return lang && (LANGUAGES as readonly string[]).includes(lang) ? agyTables[lang] : agyZh
}

/** Copy of the Plugins-settings tab that toggles the two panel tabs. */
export interface PanelVisibilityStrings {
  tabLabel: string
  hidePresetsTitle: string
  hidePresetsDesc: string
  hideAgyTitle: string
  hideAgyDesc: string
  maxRowsTitle: string
  maxRowsDesc: string
  disabledHint: string
  writeFailed: string
}

const panelVisibilityZh: PanelVisibilityStrings = {
  tabLabel: '子智能体面板',
  hidePresetsTitle: '隐藏「子智能体」tab',
  hidePresetsDesc: '即时生效；对应配置键 hidePresetsEntry（默认 false）。',
  hideAgyTitle: '隐藏「外部任务」tab',
  hideAgyDesc: '即时生效；对应配置键 hideAgyEntry（默认 false）。',
  maxRowsTitle: '状态条最多显示几个子代理',
  maxRowsDesc: '超出部分折叠为「+N」；对应配置键 widgetMaxRows（默认 3，范围 1–10）。',
  disabledHint: '配置尚未就绪或不可写，开关暂不可用。',
  writeFailed: '写入失败，开关已恢复为配置值。请重试。',
}

const panelVisibilityEn: PanelVisibilityStrings = {
  tabLabel: 'Subagent panel',
  hidePresetsTitle: 'Hide the "Subagents" tab',
  hidePresetsDesc: 'Applies immediately; config key hidePresetsEntry (default false).',
  hideAgyTitle: 'Hide the "External tasks" tab',
  hideAgyDesc: 'Applies immediately; config key hideAgyEntry (default false).',
  maxRowsTitle: 'Subagent rows shown in the dock',
  maxRowsDesc: 'Extra rows collapse into "+N"; config key widgetMaxRows (default 3, range 1–10).',
  disabledHint: 'Settings are not ready or writable; the switches are disabled.',
  writeFailed: 'Write failed; the switch was restored to its configured value. Please retry.',
}

/** New ru/es entries intentionally use English placeholders until translated. */
const panelVisibilityRu: PanelVisibilityStrings = { ...panelVisibilityEn }
const panelVisibilityEs: PanelVisibilityStrings = { ...panelVisibilityEn }
const panelVisibilityTables: Record<Language, PanelVisibilityStrings> = {
  zh: panelVisibilityZh, en: panelVisibilityEn, ru: panelVisibilityRu, es: panelVisibilityEs,
}

/** Unknown or missing languages fall back to Chinese; ru/es use their English placeholder tables. */
export function panelVisibilityStringsFor(lang: Language | undefined): PanelVisibilityStrings {
  return lang && (LANGUAGES as readonly string[]).includes(lang) ? panelVisibilityTables[lang] : panelVisibilityZh
}
