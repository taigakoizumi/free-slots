'use strict';

const {
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  getLanguage,
  normalizePath,
  setIcon,
} = require('obsidian');

const DATE_MS = 24 * 60 * 60 * 1000;
const SUPPORTED_LOCALES = ['en', 'zh', 'de', 'ru', 'ja'];
const WEEKDAYS = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
};

const DATE_HEADING_RE = /^(\d{4}-\d{2}-\d{2})(?:\b|\s|$)/;
const FILE_DATE_RE = /(?:^|\/)(\d{4}-\d{2}-\d{2})\.md$/i;
const ALL_DAY_RE = /^(?:終日|全天|all[\s-]?day|ganztägig|ganztags|весь\s+день)(?:\s+|　+|[:：]\s*)(.+)$/i;
const TIME_RANGE_RE = /^(\d{1,2}):(\d{2})\s*[-–—〜~]\s*(\d{1,2}):(\d{2})(?:\s+|　+)(.+)$/;
const TIME_POINT_RE = /^(\d{1,2}):(\d{2})(?:\s+|　+)(.+)$/;

const DEFAULT_SETTINGS = {
  language: 'auto',
  scheduleNotePath: 'Free Slots Schedule.md',
  scanVaultNotes: true,
  scheduleHeadings: 'Schedule, 日程, Termine, Расписание, 予定',
  excludedFolders: 'Templates',
  defaultRangeDays: 7,
  workStart: '09:00',
  workEnd: '22:00',
  minSlotMinutes: 60,
  bufferMinutes: 0,
  pointEventMinutes: 60,
  allDayHandling: 'note', // 'note' | 'block' | 'ignore'
  outputFormat: 'compact', // 'compact' | 'bullets' | 'grouped'
  includeEmptyDays: false,
  skipWeekendsByDefault: false,
};

const MESSAGES = {
  en: {
    pluginTitle: 'Free Slots',
    ribbonTitle: 'Find and copy free slots',
    cmdOpen: 'Find and copy free slots',
    cmdOpen7: 'Find free slots (next 7 days)',
    cmdOpen14: 'Find free slots (next 14 days)',
    cmdQuickCopy: 'Quick-copy next 7 days free slots',
    modalTitle: 'Free Slots',
    modeFree: 'Free slots',
    modeBusy: 'Schedule',
    daysLabel: n => `${n}d`,
    settingsTitle: 'Plugin settings',
    labelStart: 'Start',
    labelEnd: 'End',
    labelMinSlot: 'Min slot',
    labelBuffer: 'Buffer',
    labelFormat: 'Format',
    labelAllDay: 'All-day',
    minutesOpt: m => `${m}m`,
    bufferNone: 'None',
    formatCompact: 'Compact',
    formatBullets: 'Bullets',
    formatGrouped: 'Grouped',
    allDayNote: 'Add note',
    allDayBlock: 'Block day',
    allDayIgnore: 'Ignore',
    daysSectionLabel: 'Select dates',
    selectAll: 'All',
    selectWeekdays: 'Weekdays',
    selectClear: 'Clear',
    quickAddToggle: 'Add busy event',
    quickAddDate: 'Date',
    quickAddTime: 'Time (e.g. 14:00-15:30 or empty = all day)',
    quickAddTitle: 'Event title',
    quickAddPlaceholder: 'Meeting or busy block…',
    quickAddSave: 'Add',
    quickAddSaved: 'Event added and slots refreshed.',
    quickAddFailed: 'Could not save the event.',
    previewLabel: 'Copy preview (editable)',
    summarySlots: (days, slots) => `${days} day(s) · ${slots} open slot(s)`,
    summaryEvents: (days, events) => `${days} day(s) · ${events} event(s)`,
    noSlotsInRange: 'No open slots match the current filters.',
    noEventsInRange: 'No scheduled events on the selected dates.',
    allDayPrefix: 'All day',
    allDayNoteSuffix: items => `(All day: ${items.join(', ')})`,
    busyFreeDay: 'No events',
    btnCopy: 'Copy to clipboard',
    btnClose: 'Close',
    noticeCopied: 'Copied to clipboard.',
    noticeCopyFallback: 'Clipboard unavailable — preview text has been selected so you can copy it manually.',
    noticeNothingToCopy: 'Nothing to copy for the selected dates.',
    // Settings (Sentence case)
    settingsGeneralHeading: 'General',
    settingsLanguageName: 'Display language',
    settingsLanguageDesc: 'Choose the interface language or follow the app setting.',
    settingsLanguageAuto: 'Auto (follow app language)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文 (Simplified Chinese)',
    settingsLanguageDe: 'Deutsch (German)',
    settingsLanguageRu: 'Русский (Russian)',
    settingsLanguageJa: '日本語 (Japanese)',
    settingsScheduleNoteName: 'Schedule note path',
    settingsScheduleNoteDesc: 'Markdown note where events added from Free Slots are saved (created automatically if missing).',
    settingsScanVaultName: 'Scan other vault notes for schedules',
    settingsScanVaultDesc: 'Also read timed events from dated notes (YYYY-MM-DD.md) and date sections (## YYYY-MM-DD) across the vault.',
    settingsHeadingsName: 'Schedule heading filter (optional)',
    settingsHeadingsDesc: 'Comma-separated heading names to restrict schedule scanning (leave empty to scan all headings in dated notes).',
    settingsExcludedFoldersName: 'Excluded folders',
    settingsExcludedFoldersDesc: 'Folders to skip when scanning the vault (one per line or comma-separated).',
    settingsDefaultsHeading: 'Default slot calculation',
    settingsWorkStartName: 'Default day start',
    settingsWorkStartDesc: 'Start of your available window (HH:MM, 24-hour).',
    settingsWorkEndName: 'Default day end',
    settingsWorkEndDesc: 'End of your available window (HH:MM, 24-hour).',
    settingsMinSlotName: 'Minimum slot length (minutes)',
    settingsMinSlotDesc: 'Ignore open gaps shorter than this duration.',
    settingsBufferName: 'Buffer around events (minutes)',
    settingsBufferDesc: 'Padding added before and after each scheduled event.',
    settingsPointDurationName: 'Default duration for start-only events (minutes)',
    settingsPointDurationDesc: 'Assumed duration for entries like "14:00 Call" without an end time (0 to ignore).',
    settingsAllDayName: 'All-day event handling',
    settingsAllDayDesc: 'Choose whether all-day events block the whole day, appear as a note, or are ignored.',
    settingsFormatName: 'Default output format',
    settingsFormatDesc: 'Layout used when generating copyable text.',
    settingsSkipWeekendsName: 'Deselect weekends by default',
    settingsSkipWeekendsDesc: 'Pre-select weekdays only when opening the modal.',
    settingsSupportHeading: 'Support development',
    settingsSupportName: 'Enjoying this plugin?',
    settingsSupportDesc: 'This plugin is free and open source. You can support ongoing maintenance via the funding link.',
    settingsSupportBtn: 'Support developer',
  },
  zh: {
    pluginTitle: 'Free Slots',
    ribbonTitle: '查找并复制空闲时间',
    cmdOpen: '查找并复制空闲时间',
    cmdOpen7: '查找未来 7 天空闲时间',
    cmdOpen14: '查找未来 14 天空闲时间',
    cmdQuickCopy: '快速复制未来 7 天空闲时间',
    modalTitle: 'Free Slots',
    modeFree: '空闲时间',
    modeBusy: '日程列表',
    daysLabel: n => `${n}天`,
    settingsTitle: '插件设置',
    labelStart: '开始',
    labelEnd: '结束',
    labelMinSlot: '最小时长',
    labelBuffer: '前后缓冲',
    labelFormat: '输出格式',
    labelAllDay: '全天日程',
    minutesOpt: m => `${m}分钟`,
    bufferNone: '无',
    formatCompact: '紧凑',
    formatBullets: '列表',
    formatGrouped: '按日分组',
    allDayNote: '附加备注',
    allDayBlock: '整天占用',
    allDayIgnore: '忽略',
    daysSectionLabel: '选择日期',
    selectAll: '全选',
    selectWeekdays: '仅工作日',
    selectClear: '清空',
    quickAddToggle: '添加占用时段',
    quickAddDate: '日期',
    quickAddTime: '时间（如 14:00-15:30，留空表示全天）',
    quickAddTitle: '事件名称',
    quickAddPlaceholder: '会议或忙碌时段…',
    quickAddSave: '添加',
    quickAddSaved: '已添加日程并刷新空闲时间。',
    quickAddFailed: '无法保存日程。',
    previewLabel: '复制预览（可直接编辑）',
    summarySlots: (days, slots) => `${days} 天 · ${slots} 个空闲时段`,
    summaryEvents: (days, events) => `${days} 天 · ${events} 条日程`,
    noSlotsInRange: '当前条件下没有可用的空闲时段。',
    noEventsInRange: '所选日期暂无日程。',
    allDayPrefix: '全天',
    allDayNoteSuffix: items => `（全天：${items.join('、')}）`,
    busyFreeDay: '无日程',
    btnCopy: '复制到剪贴板',
    btnClose: '关闭',
    noticeCopied: '已复制到剪贴板。',
    noticeCopyFallback: '无法自动复制，已为您选中预览文本，请手动复制。',
    noticeNothingToCopy: '所选日期没有可复制的内容。',
    settingsGeneralHeading: '常规',
    settingsLanguageName: '显示语言',
    settingsLanguageDesc: '选择界面语言，或跟随应用语言设置。',
    settingsLanguageAuto: '自动（跟随应用语言）',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsScheduleNoteName: '日程笔记路径',
    settingsScheduleNoteDesc: '保存在 Free Slots 中添加的日程的 Markdown 笔记（不存在时自动创建）。',
    settingsScanVaultName: '扫描仓库中的其他日程笔记',
    settingsScanVaultDesc: '同时读取仓库内日期笔记（YYYY-MM-DD.md）和日期标题（## YYYY-MM-DD）中的时间段。',
    settingsHeadingsName: '日程标题过滤（可选）',
    settingsHeadingsDesc: '逗号分隔的标题名，留空则扫描日期笔记中的所有标题。',
    settingsExcludedFoldersName: '排除文件夹',
    settingsExcludedFoldersDesc: '扫描时跳过的文件夹（每行一个或逗号分隔）。',
    settingsDefaultsHeading: '默认计算参数',
    settingsWorkStartName: '默认开始时间',
    settingsWorkStartDesc: '可预约时段的开始时间（24小时制 HH:MM）。',
    settingsWorkEndName: '默认结束时间',
    settingsWorkEndDesc: '可预约时段的结束时间（24小时制 HH:MM）。',
    settingsMinSlotName: '最小空闲时长（分钟）',
    settingsMinSlotDesc: '忽略短于此时长的空档。',
    settingsBufferName: '日程前后缓冲（分钟）',
    settingsBufferDesc: '在每个日程前后自动预留的缓冲时间。',
    settingsPointDurationName: '无结束时间日程的默认时长（分钟）',
    settingsPointDurationDesc: '用于“14:00 会议”这类仅含开始时间的日程（0 表示忽略）。',
    settingsAllDayName: '全天日程处理方式',
    settingsAllDayDesc: '选择全天日程是整天占用、附加备注还是忽略。',
    settingsFormatName: '默认输出格式',
    settingsFormatDesc: '生成可复制文本时的排版样式。',
    settingsSkipWeekendsName: '默认不选中周末',
    settingsSkipWeekendsDesc: '打开弹窗时仅预选工作日。',
    settingsSupportHeading: '支持开发',
    settingsSupportName: '喜欢这个插件吗？',
    settingsSupportDesc: '本插件免费且开源，您可以通过赞助链接支持后续维护。',
    settingsSupportBtn: '支持开发者',
  },
  de: {
    pluginTitle: 'Free Slots',
    ribbonTitle: 'Freie Zeitfenster finden und kopieren',
    cmdOpen: 'Freie Zeitfenster finden und kopieren',
    cmdOpen7: 'Freie Zeitfenster (nächste 7 Tage)',
    cmdOpen14: 'Freie Zeitfenster (nächste 14 Tage)',
    cmdQuickCopy: 'Freie Zeitfenster der nächsten 7 Tage direkt kopieren',
    modalTitle: 'Free Slots',
    modeFree: 'Freie Zeiten',
    modeBusy: 'Termine',
    daysLabel: n => `${n} T.`,
    settingsTitle: 'Plugin-Einstellungen',
    labelStart: 'Start',
    labelEnd: 'Ende',
    labelMinSlot: 'Min. Dauer',
    labelBuffer: 'Puffer',
    labelFormat: 'Format',
    labelAllDay: 'Ganztägig',
    minutesOpt: m => `${m} Min.`,
    bufferNone: 'Keiner',
    formatCompact: 'Kompakt',
    formatBullets: 'Liste',
    formatGrouped: 'Gruppiert',
    allDayNote: 'Hinweis',
    allDayBlock: 'Tag blockieren',
    allDayIgnore: 'Ignorieren',
    daysSectionLabel: 'Tage auswählen',
    selectAll: 'Alle',
    selectWeekdays: 'Werktage',
    selectClear: 'Leeren',
    quickAddToggle: 'Termin hinzufügen',
    quickAddDate: 'Datum',
    quickAddTime: 'Zeit (z. B. 14:00-15:30 oder leer = ganztägig)',
    quickAddTitle: 'Titel',
    quickAddPlaceholder: 'Besprechung oder belegter Zeitraum…',
    quickAddSave: 'Hinzufügen',
    quickAddSaved: 'Termin gespeichert und Zeitfenster aktualisiert.',
    quickAddFailed: 'Termin konnte nicht gespeichert werden.',
    previewLabel: 'Vorschau zum Kopieren (bearbeitbar)',
    summarySlots: (days, slots) => `${days} Tag(e) · ${slots} freie Zeitfenster`,
    summaryEvents: (days, events) => `${days} Tag(e) · ${events} Termin(e)`,
    noSlotsInRange: 'Keine freien Zeitfenster für die gewählten Filter.',
    noEventsInRange: 'Keine Termine an den ausgewählten Tagen.',
    allDayPrefix: 'Ganztägig',
    allDayNoteSuffix: items => `(Ganztägig: ${items.join(', ')})`,
    busyFreeDay: 'Keine Termine',
    btnCopy: 'In Zwischenablage kopieren',
    btnClose: 'Schließen',
    noticeCopied: 'In die Zwischenablage kopiert.',
    noticeCopyFallback: 'Zwischenablage nicht verfügbar — Vorschautext wurde zum manuellen Kopieren markiert.',
    noticeNothingToCopy: 'Nichts zum Kopieren für die gewählten Tage.',
    settingsGeneralHeading: 'Allgemein',
    settingsLanguageName: 'Anzeigesprache',
    settingsLanguageDesc: 'Sprache wählen oder der App-Sprache folgen.',
    settingsLanguageAuto: 'Automatisch (App-Sprache folgen)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsScheduleNoteName: 'Pfad der Terminnotiz',
    settingsScheduleNoteDesc: 'Markdown-Notiz für Termine aus Free Slots (wird bei Bedarf automatisch erstellt).',
    settingsScanVaultName: 'Weitere Vault-Notizen nach Terminen durchsuchen',
    settingsScanVaultDesc: 'Liest Zeitblöcke auch aus Datumsnotizen (YYYY-MM-DD.md) und Datumsabschnitten (## YYYY-MM-DD).',
    settingsHeadingsName: 'Überschriften-Filter (optional)',
    settingsHeadingsDesc: 'Kommagetrennte Überschriften für Termine (leer lassen für alle Abschnitte).',
    settingsExcludedFoldersName: 'Ausgeschlossene Ordner',
    settingsExcludedFoldersDesc: 'Ordner, die übersprungen werden (zeilen- oder kommagetrennt).',
    settingsDefaultsHeading: 'Standard-Berechnung',
    settingsWorkStartName: 'Standard-Startzeit',
    settingsWorkStartDesc: 'Beginn des verfügbaren Zeitraums (HH:MM, 24h).',
    settingsWorkEndName: 'Standard-Endzeit',
    settingsWorkEndDesc: 'Ende des verfügbaren Zeitraums (HH:MM, 24h).',
    settingsMinSlotName: 'Mindestdauer pro Zeitfenster (Minuten)',
    settingsMinSlotDesc: 'Kürzere Lücken werden ignoriert.',
    settingsBufferName: 'Puffer vor/nach Terminen (Minuten)',
    settingsBufferDesc: 'Zusätzlicher Abstand rund um bestehende Termine.',
    settingsPointDurationName: 'Standarddauer für Einzelzeit-Termine (Minuten)',
    settingsPointDurationDesc: 'Angenommene Dauer für Einträge wie „14:00 Anruf“ ohne Endzeit (0 zum Ignorieren).',
    settingsAllDayName: 'Umgang mit ganztägigen Terminen',
    settingsAllDayDesc: 'Wählen, ob ganztägige Termine den Tag blockieren, als Hinweis erscheinen oder ignoriert werden.',
    settingsFormatName: 'Standard-Ausgabeformat',
    settingsFormatDesc: 'Format für den generierten Text.',
    settingsSkipWeekendsName: 'Wochenenden standardmäßig abwählen',
    settingsSkipWeekendsDesc: 'Beim Öffnen nur Werktage vorselektieren.',
    settingsSupportHeading: 'Entwicklung unterstützen',
    settingsSupportName: 'Gefällt dir dieses Plugin?',
    settingsSupportDesc: 'Dieses Plugin ist kostenlos und Open Source. Du kannst die Wartung über den Link unterstützen.',
    settingsSupportBtn: 'Entwicklung unterstützen',
  },
  ru: {
    pluginTitle: 'Free Slots',
    ribbonTitle: 'Найти и скопировать свободные слоты',
    cmdOpen: 'Найти и скопировать свободные слоты',
    cmdOpen7: 'Свободные слоты на 7 дней',
    cmdOpen14: 'Свободные слоты на 14 дней',
    cmdQuickCopy: 'Быстро скопировать свободные слоты на 7 дней',
    modalTitle: 'Free Slots',
    modeFree: 'Свободные слоты',
    modeBusy: 'Расписание',
    daysLabel: n => `${n} дн.`,
    settingsTitle: 'Настройки плагина',
    labelStart: 'Начало',
    labelEnd: 'Конец',
    labelMinSlot: 'Мин. слот',
    labelBuffer: 'Буфер',
    labelFormat: 'Формат',
    labelAllDay: 'Весь день',
    minutesOpt: m => `${m} мин`,
    bufferNone: 'Нет',
    formatCompact: 'Компактно',
    formatBullets: 'Список',
    formatGrouped: 'По дням',
    allDayNote: 'Примечание',
    allDayBlock: 'Занять день',
    allDayIgnore: 'Игнорировать',
    daysSectionLabel: 'Выберите даты',
    selectAll: 'Все',
    selectWeekdays: 'Будни',
    selectClear: 'Сбросить',
    quickAddToggle: 'Добавить занятое время',
    quickAddDate: 'Дата',
    quickAddTime: 'Время (напр. 14:00-15:30 или пусто = весь день)',
    quickAddTitle: 'Название события',
    quickAddPlaceholder: 'Встреча или занятый блок…',
    quickAddSave: 'Добавить',
    quickAddSaved: 'Событие добавлено, слоты обновлены.',
    quickAddFailed: 'Не удалось сохранить событие.',
    previewLabel: 'Предпросмотр (можно редактировать)',
    summarySlots: (days, slots) => `Дней: ${days} · Свободных слотов: ${slots}`,
    summaryEvents: (days, events) => `Дней: ${days} · Событий: ${events}`,
    noSlotsInRange: 'Нет свободных слотов по заданным параметрам.',
    noEventsInRange: 'На выбранные даты событий нет.',
    allDayPrefix: 'Весь день',
    allDayNoteSuffix: items => `(Весь день: ${items.join(', ')})`,
    busyFreeDay: 'Нет событий',
    btnCopy: 'Скопировать',
    btnClose: 'Закрыть',
    noticeCopied: 'Скопировано в буфер обмена.',
    noticeCopyFallback: 'Буфер обмена недоступен — текст выделен для ручного копирования.',
    noticeNothingToCopy: 'Для выбранных дат нечего копировать.',
    settingsGeneralHeading: 'Основные',
    settingsLanguageName: 'Язык интерфейса',
    settingsLanguageDesc: 'Выберите язык интерфейса или используйте язык приложения.',
    settingsLanguageAuto: 'Авто (как в приложении)',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文',
    settingsLanguageDe: 'Deutsch',
    settingsLanguageRu: 'Русский',
    settingsLanguageJa: '日本語',
    settingsScheduleNoteName: 'Путь к заметке расписания',
    settingsScheduleNoteDesc: 'Markdown-заметка для событий из Free Slots (создаётся автоматически).',
    settingsScanVaultName: 'Сканировать другие заметки хранилища',
    settingsScanVaultDesc: 'Также читать события из заметок с датой (YYYY-MM-DD.md) и заголовков (## YYYY-MM-DD).',
    settingsHeadingsName: 'Фильтр заголовков расписания (необязательно)',
    settingsHeadingsDesc: 'Заголовки через запятую (оставьте пустым для сканирования всех разделов).',
    settingsExcludedFoldersName: 'Исключённые папки',
    settingsExcludedFoldersDesc: 'Папки, пропускаемые при сканировании (по одной на строку или через запятую).',
    settingsDefaultsHeading: 'Параметры расчёта по умолчанию',
    settingsWorkStartName: 'Начало дня',
    settingsWorkStartDesc: 'Начало доступного окна (HH:MM, 24ч).',
    settingsWorkEndName: 'Конец дня',
    settingsWorkEndDesc: 'Конец доступного окна (HH:MM, 24ч).',
    settingsMinSlotName: 'Минимальная длина слота (минут)',
    settingsMinSlotDesc: 'Игнорировать промежутки короче указанного времени.',
    settingsBufferName: 'Буфер вокруг событий (минут)',
    settingsBufferDesc: 'Отступ до и после каждого события.',
    settingsPointDurationName: 'Длительность событий без времени окончания (минут)',
    settingsPointDurationDesc: 'Для записей вроде «14:00 Звонок» (0 — игнорировать).',
    settingsAllDayName: 'События на весь день',
    settingsAllDayDesc: 'Блокировать весь день, добавлять как примечание или игнорировать.',
    settingsFormatName: 'Формат вывода по умолчанию',
    settingsFormatDesc: 'Стиль форматирования текста для копирования.',
    settingsSkipWeekendsName: 'Снимать выбор с выходных по умолчанию',
    settingsSkipWeekendsDesc: 'При открытии отмечать только будние дни.',
    settingsSupportHeading: 'Поддержать разработку',
    settingsSupportName: 'Нравится плагин?',
    settingsSupportDesc: 'Плагин бесплатный и с открытым исходным кодом. Вы можете поддержать его развитие.',
    settingsSupportBtn: 'Поддержать разработчика',
  },
  ja: {
    pluginTitle: 'Free Slots',
    ribbonTitle: '空き時間を検索・コピー',
    cmdOpen: '空き時間を検索・コピー',
    cmdOpen7: '7日間の空き時間を検索',
    cmdOpen14: '14日間の空き時間を検索',
    cmdQuickCopy: '今日から7日間の空き時間を即コピー',
    modalTitle: 'Free Slots',
    modeFree: '空き時間',
    modeBusy: '予定一覧',
    daysLabel: n => `${n}日`,
    settingsTitle: 'プラグイン設定',
    labelStart: '開始',
    labelEnd: '終了',
    labelMinSlot: '最小枠',
    labelBuffer: '前後余裕',
    labelFormat: '書式',
    labelAllDay: '終日予定',
    minutesOpt: m => `${m}分`,
    bufferNone: 'なし',
    formatCompact: '1行まとめ',
    formatBullets: '箇条書き',
    formatGrouped: '日付別改行',
    allDayNote: '注記を添える',
    allDayBlock: '終日ブロック',
    allDayIgnore: '無視する',
    daysSectionLabel: '対象日を選択',
    selectAll: 'すべて',
    selectWeekdays: '平日のみ',
    selectClear: '解除',
    quickAddToggle: '予定を追加する',
    quickAddDate: '日付',
    quickAddTime: '時刻（例: 14:00-15:30／空欄で終日）',
    quickAddTitle: '予定内容',
    quickAddPlaceholder: '打ち合わせ・予定などを入力…',
    quickAddSave: '追加',
    quickAddSaved: '予定を追加し、空き時間を再計算しました。',
    quickAddFailed: '予定を保存できませんでした。',
    previewLabel: 'コピー用プレビュー（直接編集可）',
    summarySlots: (days, slots) => `${days}日分 · 空き枠 ${slots}件`,
    summaryEvents: (days, events) => `${days}日分 · 予定 ${events}件`,
    noSlotsInRange: '条件に合う空き時間枠がありません。',
    noEventsInRange: '選択した日付に予定はありません。',
    allDayPrefix: '終日',
    allDayNoteSuffix: items => `（終日: ${items.join(' / ')}）`,
    busyFreeDay: '予定なし',
    btnCopy: 'クリップボードにコピー',
    btnClose: '閉じる',
    noticeCopied: 'クリップボードにコピーしました。',
    noticeCopyFallback: '自動コピーできない環境のため、プレビュー欄を選択しました。手動でコピーしてください。',
    noticeNothingToCopy: '選択した日付にコピー対象がありません。',
    settingsGeneralHeading: '基本設定',
    settingsLanguageName: '表示言語',
    settingsLanguageDesc: 'UIの表示言語を選びます。',
    settingsLanguageAuto: '自動（Obsidianの言語に追従）',
    settingsLanguageEn: 'English',
    settingsLanguageZh: '简体中文（中国語）',
    settingsLanguageDe: 'Deutsch（ドイツ語）',
    settingsLanguageRu: 'Русский（ロシア語）',
    settingsLanguageJa: '日本語',
    settingsScheduleNoteName: '予定保存ノートのパス',
    settingsScheduleNoteDesc: 'Free Slots から追加した予定を保存するMarkdownノートです（未作成なら自動作成）。',
    settingsScanVaultName: 'Vault内の他ノートからも予定を読み取る',
    settingsScanVaultDesc: '日付ノート（YYYY-MM-DD.md）や日付見出し（## YYYY-MM-DD）の時刻付き予定も自動で集計します。',
    settingsHeadingsName: '予定見出しフィルタ（任意）',
    settingsHeadingsDesc: 'カンマ区切りで見出し名を指定します（空欄なら日付配下の全見出しを対象にします）。',
    settingsExcludedFoldersName: '除外フォルダ',
    settingsExcludedFoldersDesc: 'スキャンから除外するフォルダ（改行またはカンマ区切り）。',
    settingsDefaultsHeading: '空き時間計算の初期値',
    settingsWorkStartName: '対象時間帯の開始',
    settingsWorkStartDesc: '空き時間を探す開始時刻（24時間制 HH:MM）。',
    settingsWorkEndName: '対象時間帯の終了',
    settingsWorkEndDesc: '空き時間を探す終了時刻（24時間制 HH:MM）。',
    settingsMinSlotName: '最小空き枠（分）',
    settingsMinSlotDesc: 'この分数未満の細切れの空き時間は除外します。',
    settingsBufferName: '予定の前後の余裕（分）',
    settingsBufferDesc: '各予定の前後に自動で確保する移動・休憩バッファです。',
    settingsPointDurationName: '開始時刻のみの予定の標準所要時間（分）',
    settingsPointDurationDesc: '「14:00 打ち合わせ」のような終了時刻なしの予定を何分枠として扱うか（0で無視）。',
    settingsAllDayName: '終日予定の扱い',
    settingsAllDayDesc: '終日予定がある日をブロックするか、注記を添えるか、無視するかを選びます。',
    settingsFormatName: 'デフォルト出力書式',
    settingsFormatDesc: 'コピー用テキストの整形形式です。',
    settingsSkipWeekendsName: '初期状態で土日を選択解除する',
    settingsSkipWeekendsDesc: 'モーダルを開いたとき、平日のみ初期選択にします。',
    settingsSupportHeading: '開発を支援',
    settingsSupportName: 'このプラグインが役立ちましたか？',
    settingsSupportDesc: '本プラグインは無料で公開しています。開発・保守の支援リンクから応援いただけます。',
    settingsSupportBtn: '開発者を支援する',
  },
};

function renderIcon(el, name) {
  if (typeof setIcon === 'function') setIcon(el, name);
}

function pad2(num) {
  return String(num).padStart(2, '0');
}

function resolveLocale(languageSetting) {
  if (SUPPORTED_LOCALES.includes(languageSetting)) return languageSetting;
  let detected = '';
  try {
    if (typeof getLanguage === 'function') detected = getLanguage() || '';
  } catch {
    detected = '';
  }
  if (!detected && typeof navigator !== 'undefined') {
    detected = navigator.language || '';
  }
  const normalized = detected.toLowerCase();
  if (normalized.startsWith('zh')) return 'zh';
  if (normalized.startsWith('de')) return 'de';
  if (normalized.startsWith('ru')) return 'ru';
  if (normalized.startsWith('ja')) return 'ja';
  return 'en';
}

function todayLocal(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function addDays(day, offset) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + offset * DATE_MS).toISOString().slice(0, 10);
}

function isValidIsoDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const ts = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(ts) && new Date(ts).toISOString().slice(0, 10) === iso;
}

function dayOfWeek(day) {
  return new Date(Date.parse(`${day}T00:00:00Z`)).getUTCDay();
}

function isWeekend(day) {
  const wd = dayOfWeek(day);
  return wd === 0 || wd === 6;
}

function formatDateLabel(day, locale, referenceYear = day.slice(0, 4)) {
  const wd = (WEEKDAYS[locale] ?? WEEKDAYS.en)[dayOfWeek(day)];
  const shortMd = `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}`;
  const fullPrefix = day.slice(0, 4) === referenceYear ? shortMd : `${day.slice(0, 4)}/${shortMd}`;
  if (locale === 'ja' || locale === 'zh') return `${fullPrefix}（${wd}）`;
  return `${fullPrefix} (${wd})`;
}

function parseClockMinutes(hourStr, minStr) {
  const hour = Number(hourStr);
  const minute = Number(minStr);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  if (hour === 24 && minute === 0) return 24 * 60;
  if (hour < 0 || hour > 23) return null;
  return hour * 60 + minute;
}

function parseTimeString(str, fallbackMinutes) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(str ?? '').trim());
  if (!m) return fallbackMinutes;
  const mins = parseClockMinutes(m[1], m[2]);
  return mins === null ? fallbackMinutes : mins;
}

function formatMinutes(totalMinutes) {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

function parseListSetting(raw) {
  return String(raw ?? '')
    .split(/[\n,、]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

function normalizeFolderSetting(raw) {
  const cleaned = String(raw ?? '').trim().replace(/^\/+|\/+$/g, '');
  return cleaned ? normalizePath(cleaned) : '';
}

function normalizeNotePath(raw, fallback) {
  const trimmed = String(raw ?? '').trim() || fallback;
  const withExt = /\.md$/i.test(trimmed) ? trimmed : `${trimmed}.md`;
  return normalizePath(withExt);
}

function isPathInFolder(path, folder) {
  if (!folder) return false;
  const p = path.toLowerCase();
  const f = folder.toLowerCase();
  return p === f || p.startsWith(`${f}/`);
}

function visibleLines(lines) {
  let frontmatter = /^\uFEFF?---\s*$/.test(lines[0] ?? '');
  let fence = null;
  return lines.map((line, index) => {
    if (frontmatter) {
      if (index > 0 && /^(?:---|\.\.\.)\s*$/.test(line)) frontmatter = false;
      return '';
    }
    const marker = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
        fence = null;
      }
      return '';
    }
    if (marker) {
      fence = marker[1];
      return '';
    }
    return line;
  });
}

function headingOf(line) {
  return /^\s{0,3}(#{1,6})[ \t]+(.+?)\s*#*\s*$/.exec(line);
}

function stripInlineMarkdown(text) {
  return String(text ?? '')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, alias) => (alias ? alias.trim() : target.split('/').pop()))
    .replace(/\[([^\]\n]+)\]\((?:https?:\/\/|mailto:)[^)\s]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*|`([^`]+)`/g, (_, bold, code) => bold ?? code)
    .trim();
}

function parseScheduleLine(rawLine) {
  const cleaned = rawLine
    .trim()
    .replace(/^[-*+](?:\s+|$)/, '')
    .replace(/^\[[ xX]\]\s*/, '')
    .trim();
  if (!cleaned || /^([-*_])\1{2,}$/.test(cleaned) || /^<!--.*-->$/.test(cleaned)) return null;

  const allday = ALL_DAY_RE.exec(cleaned);
  if (allday) {
    return { kind: 'allday', startMin: null, endMin: null, body: stripInlineMarkdown(allday[1]) };
  }
  const range = TIME_RANGE_RE.exec(cleaned);
  if (range) {
    const startMin = parseClockMinutes(range[1], range[2]);
    const endMin = parseClockMinutes(range[3], range[4]);
    if (startMin !== null && endMin !== null && endMin > startMin) {
      return { kind: 'range', startMin, endMin, body: stripInlineMarkdown(range[5]) };
    }
  }
  const point = TIME_POINT_RE.exec(cleaned);
  if (point) {
    const startMin = parseClockMinutes(point[1], point[2]);
    if (startMin !== null) {
      return { kind: 'point', startMin, endMin: null, body: stripInlineMarkdown(point[3]) };
    }
  }
  return null;
}

function extractEventsFromNote(path, content, targetDaySet, allowedHeadingsSet) {
  const eventsByDay = new Map();
  const fileMatch = FILE_DATE_RE.exec(normalizePath(path));
  const fileDay = fileMatch && isValidIsoDate(fileMatch[1]) ? fileMatch[1] : null;

  const rawLines = content.split(/\r?\n/);
  const lines = visibleLines(rawLines);

  let activeDay = fileDay;
  let headingAllowed = true;
  let currentSubHeading = '';

  for (const line of lines) {
    const h = headingOf(line);
    if (h) {
      const level = h[1].length;
      const text = h[2].trim();
      const dateMatch = DATE_HEADING_RE.exec(text);
      if (dateMatch && isValidIsoDate(dateMatch[1])) {
        activeDay = dateMatch[1];
        currentSubHeading = '';
        headingAllowed = true;
      } else {
        if (!fileDay && level <= 2) {
          activeDay = null;
        }
        currentSubHeading = text.toLowerCase();
        headingAllowed = !allowedHeadingsSet.size || allowedHeadingsSet.has(currentSubHeading);
      }
      continue;
    }

    if (!activeDay || !targetDaySet.has(activeDay) || !headingAllowed) continue;
    const parsed = parseScheduleLine(line);
    if (!parsed) continue;
    const list = eventsByDay.get(activeDay) ?? [];
    list.push({ ...parsed, day: activeDay, path });
    eventsByDay.set(activeDay, list);
  }

  return eventsByDay;
}

function computeDayFreeSlots(events, options) {
  const {
    startMin,
    endMin,
    minSlotMin,
    bufferMin,
    pointEventMin,
    allDayHandling,
  } = options;

  if (endMin <= startMin) return { slots: [], allDayNotes: [], blocked: true };

  const allDayNotes = [];
  const busy = [];

  for (const ev of events) {
    if (ev.kind === 'allday') {
      allDayNotes.push(ev.body);
      if (allDayHandling === 'block') {
        return { slots: [], allDayNotes, blocked: true };
      }
      continue;
    }
    if (ev.kind === 'range') {
      const s = Math.max(startMin, ev.startMin - bufferMin);
      const e = Math.min(endMin, ev.endMin + bufferMin);
      if (e > s) busy.push([s, e]);
    } else if (ev.kind === 'point' && pointEventMin > 0) {
      const s = Math.max(startMin, ev.startMin - bufferMin);
      const e = Math.min(endMin, ev.startMin + pointEventMin + bufferMin);
      if (e > s) busy.push([s, e]);
    }
  }

  busy.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged = [];
  for (const interval of busy) {
    if (!merged.length || interval[0] > merged[merged.length - 1][1]) {
      merged.push([...interval]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], interval[1]);
    }
  }

  const slots = [];
  let cursor = startMin;
  for (const [bStart, bEnd] of merged) {
    if (bStart - cursor >= minSlotMin) {
      slots.push([cursor, bStart]);
    }
    cursor = Math.max(cursor, bEnd);
  }
  if (endMin - cursor >= minSlotMin) {
    slots.push([cursor, endMin]);
  }

  return {
    slots,
    allDayNotes: allDayHandling === 'note' ? allDayNotes : [],
    blocked: false,
  };
}

function formatAvailabilityOutput({
  days,
  selectedDays,
  eventsByDay,
  mode,
  format,
  calcOptions,
  locale,
  t,
}) {
  const referenceYear = days[0]?.slice(0, 4) ?? todayLocal().slice(0, 4);
  const chosenDays = days.filter(d => selectedDays.has(d));
  const lines = [];
  let totalCount = 0;
  let activeDays = 0;

  if (mode === 'free') {
    for (const day of chosenDays) {
      const events = eventsByDay.get(day) ?? [];
      const { slots, allDayNotes } = computeDayFreeSlots(events, calcOptions);
      if (!slots.length) continue;

      activeDays++;
      totalCount += slots.length;
      const dateText = formatDateLabel(day, locale, referenceYear);
      const noteSuffix = allDayNotes.length ? ` ${t.allDayNoteSuffix(allDayNotes)}` : '';

      if (format === 'compact') {
        const sep = locale === 'ja' ? ' / ' : ', ';
        const slotText = slots.map(([s, e]) => `${formatMinutes(s)}-${formatMinutes(e)}`).join(sep);
        const colon = (locale === 'ja' || locale === 'zh') ? ' ' : ': ';
        lines.push(`${dateText}${colon}${slotText}${noteSuffix}`);
      } else if (format === 'bullets') {
        for (let i = 0; i < slots.length; i++) {
          const [s, e] = slots[i];
          const extra = i === 0 ? noteSuffix : '';
          lines.push(`- ${dateText} ${formatMinutes(s)}-${formatMinutes(e)}${extra}`);
        }
      } else {
        lines.push(`${dateText}${noteSuffix}`);
        for (const [s, e] of slots) {
          lines.push(`- ${formatMinutes(s)}-${formatMinutes(e)}`);
        }
      }
    }
    return {
      text: lines.join('\n'),
      activeDays,
      totalCount,
    };
  }

  // Busy schedule mode
  for (const day of chosenDays) {
    const events = (eventsByDay.get(day) ?? []).slice().sort((a, b) => {
      const ak = a.kind === 'allday' ? -1 : (a.startMin ?? 9999);
      const bk = b.kind === 'allday' ? -1 : (b.startMin ?? 9999);
      return ak - bk;
    });
    if (!events.length) continue;
    activeDays++;
    totalCount += events.length;
    const dateText = formatDateLabel(day, locale, referenceYear);
    lines.push(dateText);
    for (const ev of events) {
      const prefix = ev.kind === 'allday'
        ? t.allDayPrefix
        : ev.kind === 'range'
          ? `${formatMinutes(ev.startMin)}-${formatMinutes(ev.endMin)}`
          : formatMinutes(ev.startMin);
      lines.push(`- ${prefix} ${ev.body}`);
    }
  }

  return {
    text: lines.join('\n'),
    activeDays,
    totalCount,
  };
}

function lineStarts(content) {
  return [0, ...Array.from(content.matchAll(/\r?\n/g), m => m.index + m[0].length)];
}

function appendEventToScheduleNote(content, day, scheduleHeading, entryLine) {
  const newline = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  const starts = lineStarts(content);
  const headings = visibleLines(lines).map(headingOf);

  let dayStart = -1;
  let dayEnd = lines.length;
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    if (!h) continue;
    const level = h[1].length;
    if (dayStart !== -1 && level <= 2) {
      dayEnd = i;
      break;
    }
    const m = DATE_HEADING_RE.exec(h[2].trim());
    if (dayStart === -1 && level === 2 && m && m[1] === day) {
      dayStart = i;
    }
  }

  if (dayStart === -1) {
    const block = [`## ${day}`, '', `### ${scheduleHeading}`, entryLine, ''].join(newline);
    for (let i = 0; i < headings.length; i++) {
      const h = headings[i];
      if (!h || h[1].length !== 2) continue;
      const m = DATE_HEADING_RE.exec(h[2].trim());
      if (m && isValidIsoDate(m[1]) && m[1] < day) {
        return content.slice(0, starts[i]) + `${block}${newline}` + content.slice(starts[i]);
      }
    }
    const prefix = content.length === 0 ? '' : (content.endsWith('\n') ? newline : newline + newline);
    return content + `${prefix}${block}`;
  }

  // Find ### scheduleHeading inside the date block
  let subIndex = -1;
  for (let i = dayStart + 1; i < dayEnd; i++) {
    const h = headings[i];
    if (h && h[1].length === 3 && h[2].trim().toLowerCase() === scheduleHeading.trim().toLowerCase()) {
      subIndex = i;
      break;
    }
  }

  if (subIndex === -1) {
    const pos = dayEnd < lines.length ? starts[dayEnd] : content.length;
    const prefix = pos === content.length && content.length > 0 ? (content.endsWith('\n') ? newline : newline + newline) : '';
    const suffix = dayEnd < lines.length ? newline : '';
    return content.slice(0, pos) + `${prefix}### ${scheduleHeading}${newline}${entryLine}${newline}${suffix}` + content.slice(pos);
  }

  let insertAt = subIndex + 1;
  while (insertAt < dayEnd && !lines[insertAt].trim()) insertAt++;
  if (insertAt === dayEnd) {
    const pos = dayEnd < lines.length ? starts[dayEnd] : content.length;
    const prefix = pos === content.length && !content.endsWith('\n') ? newline : '';
    return content.slice(0, pos) + `${prefix}${entryLine}${newline}` + content.slice(pos);
  }
  const gap = headings[insertAt] ? newline : '';
  return content.slice(0, starts[insertAt]) + `${entryLine}${newline}${gap}` + content.slice(starts[insertAt]);
}

class FreeSlotsModal extends Modal {
  constructor(app, plugin, initialDays = null) {
    super(app);
    this.plugin = plugin;
    const s = plugin.settings;
    this.rangeDays = initialDays ?? s.defaultRangeDays;
    this.mode = 'free';
    this.workStart = s.workStart;
    this.workEnd = s.workEnd;
    this.minSlotMin = s.minSlotMinutes;
    this.bufferMin = s.bufferMinutes;
    this.allDayHandling = s.allDayHandling;
    this.outputFormat = s.outputFormat;
    this.showQuickAdd = false;
    this.days = [];
    this.selectedDays = new Set();
    this.eventsByDay = new Map();
    this.previewEl = null;
    this.summaryEl = null;
  }

  async onOpen() {
    this.modalEl?.addClass?.('free-slots-modal');
    await this.loadRange(this.rangeDays, true);
  }

  onClose() {
    this.contentEl.empty();
  }

  async loadRange(numDays, resetSelection = false) {
    this.rangeDays = numDays;
    const today = todayLocal();
    const newDays = [];
    for (let i = 0; i < numDays; i++) {
      newDays.push(addDays(today, i));
    }
    this.days = newDays;
    if (resetSelection) {
      this.selectedDays = new Set(
        this.plugin.settings.skipWeekendsByDefault
          ? newDays.filter(d => !isWeekend(d))
          : newDays,
      );
    } else {
      const nextSelected = new Set();
      for (const d of newDays) {
        if (this.selectedDays.has(d)) nextSelected.add(d);
      }
      if (!nextSelected.size) {
        for (const d of newDays) nextSelected.add(d);
      }
      this.selectedDays = nextSelected;
    }

    this.eventsByDay = await this.plugin.collectEvents(this.days);
    this.render();
  }

  getCalcOptions() {
    return {
      startMin: parseTimeString(this.workStart, 9 * 60),
      endMin: parseTimeString(this.workEnd, 22 * 60),
      minSlotMin: this.minSlotMin,
      bufferMin: this.bufferMin,
      pointEventMin: this.plugin.settings.pointEventMinutes,
      allDayHandling: this.allDayHandling,
    };
  }

  updatePreview() {
    const { locale, t } = this.plugin.getLocaleBundle();
    const result = formatAvailabilityOutput({
      days: this.days,
      selectedDays: this.selectedDays,
      eventsByDay: this.eventsByDay,
      mode: this.mode,
      format: this.outputFormat,
      calcOptions: this.getCalcOptions(),
      locale,
      t,
    });

    if (this.summaryEl) {
      this.summaryEl.textContent = this.mode === 'free'
        ? t.summarySlots(result.activeDays, result.totalCount)
        : t.summaryEvents(result.activeDays, result.totalCount);
    }
    if (this.previewEl) {
      this.previewEl.value = result.text;
      this.previewEl.placeholder = this.mode === 'free' ? t.noSlotsInRange : t.noEventsInRange;
    }
  }

  render() {
    const { locale, t } = this.plugin.getLocaleBundle();
    this.setTitle(t.modalTitle);
    const root = this.contentEl;
    root.empty();
    const wrap = root.createDiv({ cls: 'free-slots' });

    // Top bar: mode switch, range selector, settings button
    const topBar = wrap.createDiv({ cls: 'free-slots-topbar' });
    const modeSeg = topBar.createDiv({ cls: 'free-slots-segment' });
    const addModeBtn = (mode, label) => {
      const btn = modeSeg.createEl('button', {
        type: 'button',
        text: label,
        cls: `free-slots-seg-btn${this.mode === mode ? ' is-active' : ''}`,
      });
      btn.addEventListener('click', () => {
        if (this.mode === mode) return;
        this.mode = mode;
        this.render();
      });
    };
    addModeBtn('free', t.modeFree);
    addModeBtn('busy', t.modeBusy);

    const rightControls = topBar.createDiv({ cls: 'free-slots-top-right' });
    const rangeSeg = rightControls.createDiv({ cls: 'free-slots-segment' });
    for (const d of [7, 14, 30]) {
      const btn = rangeSeg.createEl('button', {
        type: 'button',
        text: t.daysLabel(d),
        cls: `free-slots-seg-btn${this.rangeDays === d ? ' is-active' : ''}`,
      });
      btn.addEventListener('click', () => {
        if (this.rangeDays === d) return;
        this.loadRange(d, true);
      });
    }

    const gearBtn = rightControls.createEl('button', {
      type: 'button',
      cls: 'free-slots-icon-btn',
      attr: { title: t.settingsTitle, 'aria-label': t.settingsTitle },
    });
    renderIcon(gearBtn, 'settings');
    gearBtn.addEventListener('click', () => {
      this.close();
      this.plugin.openSettings();
    });

    // Slot options (only in free mode)
    if (this.mode === 'free') {
      const controls = wrap.createDiv({ cls: 'free-slots-controls' });

      const addField = (labelText, builder) => {
        const field = controls.createDiv({ cls: 'free-slots-field' });
        field.createEl('label', { text: labelText });
        builder(field);
      };

      addField(t.labelStart, field => {
        const input = field.createEl('input', { type: 'time' });
        input.value = this.workStart;
        input.addEventListener('change', () => {
          this.workStart = input.value || '09:00';
          this.updatePreview();
        });
      });

      addField(t.labelEnd, field => {
        const input = field.createEl('input', { type: 'time' });
        input.value = this.workEnd;
        input.addEventListener('change', () => {
          this.workEnd = input.value || '22:00';
          this.updatePreview();
        });
      });

      addField(t.labelMinSlot, field => {
        const sel = field.createEl('select');
        for (const m of [30, 60, 90, 120]) {
          const opt = sel.createEl('option', { text: t.minutesOpt(m), value: String(m) });
          if (m === this.minSlotMin) opt.selected = true;
        }
        sel.addEventListener('change', () => {
          this.minSlotMin = Number(sel.value) || 60;
          this.updatePreview();
        });
      });

      addField(t.labelBuffer, field => {
        const sel = field.createEl('select');
        for (const m of [0, 15, 30]) {
          const opt = sel.createEl('option', { text: m === 0 ? t.bufferNone : t.minutesOpt(m), value: String(m) });
          if (m === this.bufferMin) opt.selected = true;
        }
        sel.addEventListener('change', () => {
          this.bufferMin = Number(sel.value) || 0;
          this.updatePreview();
        });
      });

      addField(t.labelFormat, field => {
        const sel = field.createEl('select');
        for (const [val, label] of [
          ['compact', t.formatCompact],
          ['bullets', t.formatBullets],
          ['grouped', t.formatGrouped],
        ]) {
          const opt = sel.createEl('option', { text: label, value: val });
          if (val === this.outputFormat) opt.selected = true;
        }
        sel.addEventListener('change', () => {
          this.outputFormat = sel.value;
          this.updatePreview();
        });
      });

      addField(t.labelAllDay, field => {
        const sel = field.createEl('select');
        for (const [val, label] of [
          ['note', t.allDayNote],
          ['block', t.allDayBlock],
          ['ignore', t.allDayIgnore],
        ]) {
          const opt = sel.createEl('option', { text: label, value: val });
          if (val === this.allDayHandling) opt.selected = true;
        }
        sel.addEventListener('change', () => {
          this.allDayHandling = sel.value;
          this.updatePreview();
        });
      });
    }

    // Date selection chips
    const daysBlock = wrap.createDiv({ cls: 'free-slots-days-block' });
    const daysHeader = daysBlock.createDiv({ cls: 'free-slots-section-head' });
    daysHeader.createSpan({ text: t.daysSectionLabel, cls: 'free-slots-label' });
    const bulkBtns = daysHeader.createDiv({ cls: 'free-slots-bulk-btns' });
    const addBulk = (label, fn) => {
      const b = bulkBtns.createEl('button', { type: 'button', text: label, cls: 'free-slots-mini-btn' });
      b.addEventListener('click', () => {
        fn();
        this.render();
      });
    };
    addBulk(t.selectAll, () => { this.selectedDays = new Set(this.days); });
    addBulk(t.selectWeekdays, () => { this.selectedDays = new Set(this.days.filter(d => !isWeekend(d))); });
    addBulk(t.selectClear, () => { this.selectedDays = new Set(); });

    const chipGrid = daysBlock.createDiv({ cls: 'free-slots-chips' });
    const referenceYear = this.days[0]?.slice(0, 4);
    for (const day of this.days) {
      const isSelected = this.selectedDays.has(day);
      const count = (this.eventsByDay.get(day) ?? []).length;
      const chip = chipGrid.createEl('button', {
        type: 'button',
        cls: `free-slots-chip${isSelected ? ' is-active' : ''}${isWeekend(day) ? ' is-weekend' : ''}`,
        attr: { 'aria-pressed': String(isSelected) },
      });
      chip.createSpan({ text: formatDateLabel(day, locale, referenceYear) });
      if (count > 0) {
        chip.createSpan({ text: String(count), cls: 'free-slots-chip-badge' });
      }
      chip.addEventListener('click', () => {
        if (this.selectedDays.has(day)) this.selectedDays.delete(day);
        else this.selectedDays.add(day);
        this.render();
      });
    }

    // Collapsible quick-add busy event (standalone support)
    const addBlock = wrap.createDiv({ cls: 'free-slots-quickadd' });
    const toggleAddBtn = addBlock.createEl('button', {
      type: 'button',
      cls: 'free-slots-quickadd-toggle',
    });
    const addIcon = toggleAddBtn.createSpan({ cls: 'free-slots-btn-icon', attr: { 'aria-hidden': 'true' } });
    renderIcon(addIcon, this.showQuickAdd ? 'chevron-down' : 'plus-circle');
    toggleAddBtn.createSpan({ text: t.quickAddToggle });
    toggleAddBtn.addEventListener('click', () => {
      this.showQuickAdd = !this.showQuickAdd;
      this.render();
    });

    if (this.showQuickAdd) {
      const form = addBlock.createEl('form', { cls: 'free-slots-quickadd-form' });
      const dateInput = form.createEl('input', { type: 'date' });
      dateInput.value = this.days[0] ?? todayLocal();
      dateInput.required = true;
      dateInput.setAttribute('aria-label', t.quickAddDate);

      const timeInput = form.createEl('input', {
        type: 'text',
        attr: { placeholder: t.quickAddTime, 'aria-label': t.quickAddTime },
      });

      const titleInput = form.createEl('input', {
        type: 'text',
        attr: { placeholder: t.quickAddPlaceholder, 'aria-label': t.quickAddTitle },
      });
      titleInput.required = true;

      const submitBtn = form.createEl('button', { type: 'submit', text: t.quickAddSave, cls: 'mod-cta' });
      form.addEventListener('submit', async ev => {
        ev.preventDefault();
        const title = titleInput.value.trim();
        if (!title || submitBtn.disabled) return;
        submitBtn.disabled = true;
        try {
          await this.plugin.addBusyEvent({
            day: dateInput.value || todayLocal(),
            time: timeInput.value.trim(),
            title,
          });
          new Notice(t.quickAddSaved);
          this.eventsByDay = await this.plugin.collectEvents(this.days);
          this.render();
        } catch (error) {
          console.error('Free Slots: failed to add event', error);
          new Notice(t.quickAddFailed);
          submitBtn.disabled = false;
        }
      });
    }

    // Preview box
    const previewBlock = wrap.createDiv({ cls: 'free-slots-preview-block' });
    const previewHead = previewBlock.createDiv({ cls: 'free-slots-section-head' });
    previewHead.createSpan({ text: t.previewLabel, cls: 'free-slots-label' });
    this.summaryEl = previewHead.createSpan({ cls: 'free-slots-summary' });
    this.previewEl = previewBlock.createEl('textarea', { cls: 'free-slots-preview' });
    this.previewEl.rows = 7;

    // Footer actions
    const footer = wrap.createDiv({ cls: 'modal-button-container' });
    const closeBtn = footer.createEl('button', { type: 'button', text: t.btnClose });
    closeBtn.addEventListener('click', () => this.close());
    const copyBtn = footer.createEl('button', { type: 'button', text: t.btnCopy, cls: 'mod-cta' });
    copyBtn.addEventListener('click', async () => {
      const text = (this.previewEl?.value ?? '').trim();
      if (!text) {
        new Notice(t.noticeNothingToCopy);
        return;
      }
      const copied = await this.plugin.copyText(text);
      if (copied) {
        new Notice(t.noticeCopied);
        this.close();
      } else {
        this.previewEl?.focus?.();
        this.previewEl?.select?.();
        new Notice(t.noticeCopyFallback);
      }
    });

    this.updatePreview();
  }
}

class FreeSlotsSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    const { t } = this.plugin.getLocaleBundle();
    const { settings } = this.plugin;

    new Setting(containerEl).setName(t.settingsGeneralHeading).setHeading();

    new Setting(containerEl)
      .setName(t.settingsLanguageName)
      .setDesc(t.settingsLanguageDesc)
      .addDropdown(dd => dd
        .addOption('auto', t.settingsLanguageAuto)
        .addOption('en', t.settingsLanguageEn)
        .addOption('zh', t.settingsLanguageZh)
        .addOption('de', t.settingsLanguageDe)
        .addOption('ru', t.settingsLanguageRu)
        .addOption('ja', t.settingsLanguageJa)
        .setValue(settings.language)
        .onChange(async value => {
          settings.language = value;
          await this.plugin.saveSettings();
          this.display();
        }));

    new Setting(containerEl)
      .setName(t.settingsScheduleNoteName)
      .setDesc(t.settingsScheduleNoteDesc)
      .addText(text => text
        .setPlaceholder('Free Slots Schedule.md')
        .setValue(settings.scheduleNotePath)
        .onChange(async value => {
          settings.scheduleNotePath = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsScanVaultName)
      .setDesc(t.settingsScanVaultDesc)
      .addToggle(toggle => toggle
        .setValue(settings.scanVaultNotes)
        .onChange(async value => {
          settings.scanVaultNotes = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsHeadingsName)
      .setDesc(t.settingsHeadingsDesc)
      .addText(text => text
        .setPlaceholder('Schedule, 予定')
        .setValue(settings.scheduleHeadings)
        .onChange(async value => {
          settings.scheduleHeadings = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsExcludedFoldersName)
      .setDesc(t.settingsExcludedFoldersDesc)
      .addTextArea(text => {
        text
          .setPlaceholder('Templates\nArchive')
          .setValue(settings.excludedFolders)
          .onChange(async value => {
            settings.excludedFolders = value;
            await this.plugin.saveSettings();
          });
        text.inputEl.rows = 2;
      });

    new Setting(containerEl).setName(t.settingsDefaultsHeading).setHeading();

    new Setting(containerEl)
      .setName(t.settingsWorkStartName)
      .setDesc(t.settingsWorkStartDesc)
      .addText(text => text
        .setPlaceholder('09:00')
        .setValue(settings.workStart)
        .onChange(async value => {
          if (/^\d{1,2}:\d{2}$/.test(value.trim())) {
            settings.workStart = value.trim();
            await this.plugin.saveSettings();
          }
        }));

    new Setting(containerEl)
      .setName(t.settingsWorkEndName)
      .setDesc(t.settingsWorkEndDesc)
      .addText(text => text
        .setPlaceholder('22:00')
        .setValue(settings.workEnd)
        .onChange(async value => {
          if (/^\d{1,2}:\d{2}$/.test(value.trim())) {
            settings.workEnd = value.trim();
            await this.plugin.saveSettings();
          }
        }));

    new Setting(containerEl)
      .setName(t.settingsMinSlotName)
      .setDesc(t.settingsMinSlotDesc)
      .addDropdown(dd => dd
        .addOption('30', t.minutesOpt(30))
        .addOption('60', t.minutesOpt(60))
        .addOption('90', t.minutesOpt(90))
        .addOption('120', t.minutesOpt(120))
        .setValue(String(settings.minSlotMinutes))
        .onChange(async value => {
          settings.minSlotMinutes = Number(value) || 60;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsBufferName)
      .setDesc(t.settingsBufferDesc)
      .addDropdown(dd => dd
        .addOption('0', t.bufferNone)
        .addOption('15', t.minutesOpt(15))
        .addOption('30', t.minutesOpt(30))
        .setValue(String(settings.bufferMinutes))
        .onChange(async value => {
          settings.bufferMinutes = Number(value) || 0;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsPointDurationName)
      .setDesc(t.settingsPointDurationDesc)
      .addText(text => text
        .setPlaceholder('60')
        .setValue(String(settings.pointEventMinutes))
        .onChange(async value => {
          const n = Number.parseInt(value, 10);
          if (Number.isFinite(n) && n >= 0 && n <= 240) {
            settings.pointEventMinutes = n;
            await this.plugin.saveSettings();
          }
        }));

    new Setting(containerEl)
      .setName(t.settingsAllDayName)
      .setDesc(t.settingsAllDayDesc)
      .addDropdown(dd => dd
        .addOption('note', t.allDayNote)
        .addOption('block', t.allDayBlock)
        .addOption('ignore', t.allDayIgnore)
        .setValue(settings.allDayHandling)
        .onChange(async value => {
          settings.allDayHandling = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsFormatName)
      .setDesc(t.settingsFormatDesc)
      .addDropdown(dd => dd
        .addOption('compact', t.formatCompact)
        .addOption('bullets', t.formatBullets)
        .addOption('grouped', t.formatGrouped)
        .setValue(settings.outputFormat)
        .onChange(async value => {
          settings.outputFormat = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName(t.settingsSkipWeekendsName)
      .setDesc(t.settingsSkipWeekendsDesc)
      .addToggle(toggle => toggle
        .setValue(settings.skipWeekendsByDefault)
        .onChange(async value => {
          settings.skipWeekendsByDefault = value;
          await this.plugin.saveSettings();
        }));

    const fundingUrl = this.plugin.getPrimaryFundingUrl();
    if (fundingUrl) {
      new Setting(containerEl).setName(t.settingsSupportHeading).setHeading();
      new Setting(containerEl)
        .setName(t.settingsSupportName)
        .setDesc(t.settingsSupportDesc)
        .addButton(btn => btn
          .setButtonText(t.settingsSupportBtn)
          .onClick(() => {
            window.open(fundingUrl, '_blank', 'noopener,noreferrer');
          }));
    }
  }
}

class FreeSlotsPlugin extends Plugin {
  constructor(app, manifest) {
    super(app, manifest);
    this.settings = { ...DEFAULT_SETTINGS };
  }

  async onload() {
    await this.loadSettings();
    const { t } = this.getLocaleBundle();

    this.addRibbonIcon('calendar-clock', t.ribbonTitle, () => this.openModal());
    this.addCommand({ id: 'open', name: t.cmdOpen, callback: () => this.openModal() });
    this.addCommand({ id: 'open-7', name: t.cmdOpen7, callback: () => this.openModal(7) });
    this.addCommand({ id: 'open-14', name: t.cmdOpen14, callback: () => this.openModal(14) });
    this.addCommand({ id: 'quick-copy-7', name: t.cmdQuickCopy, callback: () => this.quickCopy(7) });
    this.addSettingTab(new FreeSlotsSettingTab(this.app, this));
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  getLocaleBundle() {
    const locale = resolveLocale(this.settings.language);
    return { locale, t: MESSAGES[locale] };
  }

  getPrimaryFundingUrl() {
    const funding = this.manifest?.fundingUrl;
    if (typeof funding === 'string' && funding.trim()) return funding.trim();
    if (funding && typeof funding === 'object') {
      const first = Object.values(funding).find(v => typeof v === 'string' && v.trim());
      return first ? first.trim() : '';
    }
    return '';
  }

  openSettings() {
    if (this.app.setting?.open) {
      this.app.setting.open();
      this.app.setting.openTabById?.(this.manifest.id);
    }
  }

  openModal(initialDays = null) {
    new FreeSlotsModal(this.app, this, initialDays).open();
  }

  async ensureParentFolders(filePath) {
    const { vault } = this.app;
    const segments = normalizePath(filePath).split('/').slice(0, -1);
    let current = '';
    for (const seg of segments) {
      current = current ? `${current}/${seg}` : seg;
      if (vault.getFolderByPath(current)) continue;
      try {
        await vault.createFolder(current);
      } catch (error) {
        if (!vault.getFolderByPath(current)) throw error;
      }
    }
  }

  async addBusyEvent({ day, time, title }) {
    const { t } = this.getLocaleBundle();
    const notePath = normalizeNotePath(this.settings.scheduleNotePath, DEFAULT_SETTINGS.scheduleNotePath);
    const heading = parseListSetting(this.settings.scheduleHeadings)[0] || 'Schedule';
    const prefix = time ? time : t.allDayPrefix;
    const entryLine = `- ${prefix} ${title}`;

    const existing = this.app.vault.getFileByPath(notePath);
    if (existing instanceof TFile) {
      await this.app.vault.process(existing, content => appendEventToScheduleNote(content, day, heading, entryLine));
      return;
    }

    await this.ensureParentFolders(notePath);
    const initial = appendEventToScheduleNote('', day, heading, entryLine);
    await this.app.vault.create(notePath, initial);
  }

  async collectEvents(days) {
    const { vault } = this.app;
    const targetSet = new Set(days);
    const allowedHeadings = new Set(parseListSetting(this.settings.scheduleHeadings).map(h => h.toLowerCase()));
    const excludedFolders = parseListSetting(this.settings.excludedFolders).map(normalizeFolderSetting).filter(Boolean);
    const schedulePath = normalizeNotePath(this.settings.scheduleNotePath, DEFAULT_SETTINGS.scheduleNotePath);

    let files = [];
    if (this.settings.scanVaultNotes) {
      files = vault.getMarkdownFiles().filter(file => {
        const norm = normalizePath(file.path);
        if (norm.toLowerCase() === schedulePath.toLowerCase()) return true;
        return !excludedFolders.some(folder => isPathInFolder(norm, folder));
      });
    } else {
      const f = vault.getFileByPath(schedulePath);
      if (f instanceof TFile) files = [f];
    }

    const merged = new Map();
    for (let offset = 0; offset < files.length; offset += 32) {
      const batch = await Promise.all(files.slice(offset, offset + 32).map(async file => {
        try {
          const content = await vault.cachedRead(file);
          return extractEventsFromNote(file.path, content, targetSet, allowedHeadings);
        } catch {
          return new Map();
        }
      }));
      for (const map of batch) {
        for (const [day, list] of map.entries()) {
          const acc = merged.get(day) ?? [];
          acc.push(...list);
          merged.set(day, acc);
        }
      }
    }
    return merged;
  }

  async copyText(text) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  async quickCopy(numDays = 7) {
    const { locale, t } = this.getLocaleBundle();
    const today = todayLocal();
    const days = [];
    for (let i = 0; i < numDays; i++) days.push(addDays(today, i));
    const selectedDays = new Set(this.settings.skipWeekendsByDefault ? days.filter(d => !isWeekend(d)) : days);
    const eventsByDay = await this.collectEvents(days);

    const result = formatAvailabilityOutput({
      days,
      selectedDays,
      eventsByDay,
      mode: 'free',
      format: this.settings.outputFormat,
      calcOptions: {
        startMin: parseTimeString(this.settings.workStart, 9 * 60),
        endMin: parseTimeString(this.settings.workEnd, 22 * 60),
        minSlotMin: this.settings.minSlotMinutes,
        bufferMin: this.settings.bufferMinutes,
        pointEventMin: this.settings.pointEventMinutes,
        allDayHandling: this.settings.allDayHandling,
      },
      locale,
      t,
    });

    if (!result.text) {
      new Notice(t.noticeNothingToCopy);
      return;
    }
    const copied = await this.copyText(result.text);
    new Notice(copied ? t.noticeCopied : t.noticeCopyFallback);
  }
}

module.exports = FreeSlotsPlugin;
