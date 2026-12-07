import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Coffee,
  GripVertical,
  Play,
  Repeat,
} from 'lucide-react';
import { CalendarViewMode, ItemKind, PriorityLevel, TimetableItem } from '../types';
import {
  KIND_META,
  PRIORITY_META,
  doesItemOccurOnDate,
  getMonthGridDates,
  getWeekDates,
  isItemUnmetNow,
  minutesToTime,
  timeToMinutes,
} from '../utils/timetableUtils';
import { formatDateISO } from '../services/offlineStore';

interface CalendarViewProps {
  items: TimetableItem[];
  viewMode: CalendarViewMode;
  onViewModeChange: (mode: CalendarViewMode) => void;
  anchorDate: Date;
  onAnchorDateChange: (date: Date) => void;
  selectedItemId: string | null;
  activeFocusItemId: string | null;
  onSelectItem: (item: TimetableItem) => void;
  onStartFocus: (item: TimetableItem) => void;
  onCompleteItem: (item: TimetableItem) => void;
  onMoveItemSlot: (itemId: string, newDate: string, newStartTime: string) => void;
  onOpenSwapModal: (item: TimetableItem) => void;
  onCreateAtSlot: (date: string, startTime: string) => void;
  filterKind: ItemKind | 'all';
  onFilterKindChange: (kind: ItemKind | 'all') => void;
  filterPriority: PriorityLevel | 'all';
  onFilterPriorityChange: (priority: PriorityLevel | 'all') => void;
}

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 64; // px per hour

function KindIcon({ kind, className }: { kind: ItemKind; className?: string }) {
  if (kind === 'event') return <CalendarIcon className={className} />;
  if (kind === 'task') return <CheckSquare className={className} />;
  if (kind === 'skill') return <BookOpen className={className} />;
  return <Coffee className={className} />;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  items,
  viewMode,
  onViewModeChange,
  anchorDate,
  onAnchorDateChange,
  selectedItemId,
  activeFocusItemId,
  onSelectItem,
  onStartFocus,
  onCompleteItem,
  onMoveItemSlot,
  onOpenSwapModal,
  onCreateAtSlot,
  filterKind,
  onFilterKindChange,
  filterPriority,
  onFilterPriorityChange,
}) => {
  const [navDirection, setNavDirection] = useState<number>(1);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);

  const now = new Date();
  const todayISO = formatDateISO(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filterKind !== 'all' && item.kind !== filterKind) return false;
      if (filterPriority !== 'all' && item.priority !== filterPriority) return false;
      return true;
    });
  }, [items, filterKind, filterPriority]);

  const navigate = (delta: number) => {
    setNavDirection(delta);
    const next = new Date(anchorDate);
    if (viewMode === 'week') next.setDate(anchorDate.getDate() + delta * 7);
    else if (viewMode === 'day') next.setDate(anchorDate.getDate() + delta);
    else next.setMonth(anchorDate.getMonth() + delta);
    onAnchorDateChange(next);
  };

  const goToday = () => {
    setNavDirection(0);
    onAnchorDateChange(new Date());
  };

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const monthDates = useMemo(() => getMonthGridDates(anchorDate), [anchorDate]);

  const headerRangeLabel = useMemo(() => {
    if (viewMode === 'day') {
      return anchorDate.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (viewMode === 'month') {
      return anchorDate.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      });
    }
    const first = weekDates[0];
    const last = weekDates[6];
    const sameMonth = first.getMonth() === last.getMonth();
    if (sameMonth) {
      return `${first.toLocaleDateString(undefined, { month: 'long' })} ${first.getDate()}–${last.getDate()}, ${last.getFullYear()}`;
    }
    return `${first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }, [anchorDate, viewMode, weekDates]);

  const hours = useMemo(() => {
    const arr: number[] = [];
    for (let h = START_HOUR; h <= END_HOUR; h++) arr.push(h);
    return arr;
  }, []);

  const handleDropOnHour = (e: React.DragEvent, dateISO: string, hour: number) => {
    e.preventDefault();
    setDragOverSlot(null);
    const draggedId = e.dataTransfer.getData('text/plain');
    if (!draggedId) return;
    onMoveItemSlot(draggedId, dateISO, minutesToTime(hour * 60));
  };

  const renderTimeGrid = (dates: Date[]) => {
    const totalHeight = (END_HOUR - START_HOUR + 1) * HOUR_HEIGHT;
    const nowLineTop = ((currentMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT;

    return (
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {/* Sticky Column Headers */}
        <div
          className="grid border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 shrink-0"
          style={{ gridTemplateColumns: `64px repeat(${dates.length}, minmax(0, 1fr))` }}
        >
          <div className="py-3 px-2 text-right text-[11px] font-mono text-slate-400 dark:text-slate-500 border-r border-slate-200 dark:border-slate-800">
            Time
          </div>
          {dates.map((d) => {
            const iso = formatDateISO(d);
            const isToday = iso === todayISO;
            return (
              <div
                key={iso}
                className={`py-2.5 px-3 border-r last:border-r-0 border-slate-200 dark:border-slate-800 flex items-center justify-between ${
                  isToday ? 'bg-indigo-50/60 dark:bg-indigo-950/30' : ''
                }`}
              >
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {d.toLocaleDateString(undefined, { weekday: 'short' })}
                  </span>
                  <span
                    className={`font-mono text-sm tabular-nums ${
                      isToday
                        ? 'font-bold text-indigo-600 dark:text-indigo-400'
                        : 'font-semibold text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {d.getDate()}
                  </span>
                </div>
                {isToday && (
                  <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    Today
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Scrollable Hourly Grid */}
        <div className="flex-1 overflow-y-auto relative">
          <div
            className="grid relative"
            style={{
              height: `${totalHeight}px`,
              gridTemplateColumns: `64px repeat(${dates.length}, minmax(0, 1fr))`,
            }}
          >
            {/* Hour labels column */}
            <div className="relative border-r border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40">
              {hours.map((h) => (
                <div
                  key={h}
                  className="absolute left-0 right-2 text-right font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500 -translate-y-2"
                  style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT}px` }}
                >
                  {`${String(h).padStart(2, '0')}:00`}
                </div>
              ))}
            </div>

            {/* Day columns */}
            {dates.map((d) => {
              const iso = formatDateISO(d);
              const isToday = iso === todayISO;
              const dayItems = filteredItems
                .filter((it) => doesItemOccurOnDate(it, iso))
                .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

              return (
                <div
                  key={iso}
                  className={`relative border-r last:border-r-0 border-slate-200 dark:border-slate-800 ${
                    isToday ? 'bg-indigo-50/20 dark:bg-indigo-950/10' : ''
                  }`}
                >
                  {/* Hour drop zones */}
                  {hours.map((h) => {
                    const slotKey = `${iso}-${h}`;
                    const isOver = dragOverSlot === slotKey;
                    return (
                      <div
                        key={h}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverSlot !== slotKey) setDragOverSlot(slotKey);
                        }}
                        onDragLeave={() => {
                          if (dragOverSlot === slotKey) setDragOverSlot(null);
                        }}
                        onDrop={(e) => handleDropOnHour(e, iso, h)}
                        onDoubleClick={() => onCreateAtSlot(iso, minutesToTime(h * 60))}
                        title="Double-click to schedule here or drop a task to switch slots"
                        className={`border-b border-slate-100 dark:border-slate-800/70 transition-colors ${
                          isOver ? 'bg-indigo-100/70 dark:bg-indigo-900/40' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                        }`}
                        style={{ height: `${HOUR_HEIGHT}px` }}
                      />
                    );
                  })}

                  {/* Current time line */}
                  {isToday &&
                    currentMinutes >= START_HOUR * 60 &&
                    currentMinutes <= (END_HOUR + 1) * 60 && (
                      <div
                        className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                        style={{ top: `${nowLineTop}px` }}
                      >
                        <div className="w-2 h-2 rounded-full bg-red-500 -ml-1 shrink-0" />
                        <div className="h-[1.5px] w-full bg-red-500/80" />
                      </div>
                    )}

                  {/* Scheduled items */}
                  {dayItems.map((item) => {
                    const startM = Math.max(START_HOUR * 60, timeToMinutes(item.startTime));
                    const endM = Math.min((END_HOUR + 1) * 60, Math.max(startM + 25, timeToMinutes(item.endTime)));
                    const top = ((startM - START_HOUR * 60) / 60) * HOUR_HEIGHT + 2;
                    const height = Math.max(38, ((endM - startM) / 60) * HOUR_HEIGHT - 4);
                    const kindStyle = KIND_META[item.kind];
                    const prio = PRIORITY_META[item.priority];
                    const unmet = isItemUnmetNow(item, now);
                    const isCompleted = item.status === 'completed';
                    const isFocused = activeFocusItemId === item.id;
                    const isSelected = selectedItemId === item.id;

                    return (
                      <motion.div
                        key={`${iso}-${item.id}`}
                        layout
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: isCompleted ? 0.68 : 1, scale: 1 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        draggable
                        onDragStart={(e) => {
                          const dragEvent = e as unknown as React.DragEvent;
                          if (dragEvent.dataTransfer) {
                            dragEvent.dataTransfer.setData('text/plain', item.id);
                            dragEvent.dataTransfer.effectAllowed = 'move';
                          }
                        }}
                        onClick={() => onSelectItem(item)}
                        style={{ top: `${top}px`, height: `${height}px` }}
                        className={`group absolute left-1 right-1 z-10 rounded-lg border px-2.5 py-1.5 cursor-pointer select-none overflow-hidden transition-shadow ${
                          kindStyle.cardClass
                        } ${
                          isSelected
                            ? 'ring-2 ring-indigo-500 dark:ring-indigo-400 shadow-sm'
                            : isFocused
                            ? 'ring-2 ring-emerald-500 shadow-sm'
                            : unmet
                            ? 'ring-1 ring-red-400/80 dark:ring-red-500/70'
                            : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="w-3 h-3 opacity-0 group-hover:opacity-60 shrink-0 cursor-grab" />
                            <KindIcon kind={item.kind} className={`w-3.5 h-3.5 shrink-0 ${kindStyle.textClass}`} />
                            <span
                              className={`text-xs font-semibold truncate ${
                                isCompleted ? 'line-through opacity-75' : ''
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>

                          {/* Quick action buttons on hover */}
                          <div
                            className="hidden group-hover:flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {!isCompleted && (
                              <button
                                type="button"
                                onClick={() => onStartFocus(item)}
                                title="Start focus tracking"
                                className="p-1 rounded bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                              >
                                <Play className="w-2.5 h-2.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenSwapModal(item)}
                              title="Switch or reschedule task"
                              className="p-1 rounded bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              <ArrowLeftRight className="w-2.5 h-2.5" />
                            </button>
                            {!isCompleted && (
                              <button
                                type="button"
                                onClick={() => onCompleteItem(item)}
                                title="Mark complete"
                                className="p-1 rounded bg-white/80 dark:bg-slate-900/80 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-400 cursor-pointer"
                              >
                                <Check className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {height >= 52 && (
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] truncate opacity-85">
                            <span className="font-mono tabular-nums">
                              {item.startTime}–{item.endTime}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={prio.textClass}>{prio.code}</span>
                            {unmet && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-red-600 dark:text-red-400 font-semibold">
                                  Unmet
                                </span>
                              </>
                            )}
                            {isFocused && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                  Active
                                </span>
                              </>
                            )}
                            {item.recurrence !== 'none' && (
                              <Repeat className="w-2.5 h-2.5 inline shrink-0 ml-0.5 opacity-75" />
                            )}
                          </div>
                        )}

                        {height >= 72 && item.progressPercent > 0 && item.progressPercent < 100 && (
                          <div className="mt-1.5 h-1 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-current opacity-60 transition-all duration-300"
                              style={{ width: `${item.progressPercent}%` }}
                            />
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderMonthGrid = () => {
    const currentMonth = anchorDate.getMonth();
    const weekDayHeaders = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    return (
      <div className="flex flex-col flex-1 min-h-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
          {weekDayHeaders.map((day) => (
            <div
              key={day}
              className="py-2.5 px-3 text-xs font-semibold text-slate-500 dark:text-slate-400 border-r last:border-r-0 border-slate-200 dark:border-slate-800"
            >
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 grid-rows-6 flex-1 min-h-0">
          {monthDates.map((d) => {
            const iso = formatDateISO(d);
            const inMonth = d.getMonth() === currentMonth;
            const isToday = iso === todayISO;
            const dayItems = filteredItems
              .filter((it) => doesItemOccurOnDate(it, iso))
              .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

            return (
              <div
                key={iso}
                onDoubleClick={() => onCreateAtSlot(iso, '09:00')}
                className={`p-2 border-r border-b border-slate-200 dark:border-slate-800 flex flex-col gap-1 min-h-[104px] overflow-hidden ${
                  !inMonth ? 'bg-slate-50/60 dark:bg-slate-950/40 opacity-60' : ''
                } ${isToday ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isToday
                        ? 'font-bold text-indigo-600 dark:text-indigo-400'
                        : 'font-medium text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {d.getDate()}
                  </span>
                  {dayItems.length > 0 && (
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {dayItems.length}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1 overflow-y-auto">
                  {dayItems.slice(0, 3).map((item) => {
                    const kindStyle = KIND_META[item.kind];
                    return (
                      <button
                        key={`${iso}-${item.id}`}
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className={`w-full text-left rounded border px-1.5 py-0.5 text-[11px] truncate transition-colors cursor-pointer ${
                          kindStyle.cardClass
                        } ${item.status === 'completed' ? 'line-through opacity-60' : ''}`}
                      >
                        <span className="font-mono tabular-nums mr-1">{item.startTime}</span>
                        <span className="font-medium">{item.title}</span>
                      </button>
                    );
                  })}
                  {dayItems.length > 3 && (
                    <button
                      type="button"
                      onClick={() => {
                        onAnchorDateChange(d);
                        onViewModeChange('day');
                      }}
                      className="text-left text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline px-1 cursor-pointer"
                    >
                      +{dayItems.length - 3} more
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goToday}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
            {headerRangeLabel}
          </h2>
        </div>

        {/* Filters + View switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Category Filter */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'event', label: 'Events' },
                { id: 'task', label: 'Tasks' },
                { id: 'skill', label: 'Skills' },
                { id: 'break', label: 'Breaks' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onFilterKindChange(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterKind === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Priority Filter */}
          <select
            value={filterPriority}
            onChange={(e) => onFilterPriorityChange(e.target.value as PriorityLevel | 'all')}
            aria-label="Filter by priority"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">P1 · Urgent</option>
            <option value="high">P2 · High</option>
            <option value="medium">P3 · Medium</option>
            <option value="low">P4 · Low</option>
          </select>

          {/* View Mode Segmented Control */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            {(['day', 'week', 'month'] as CalendarViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onViewModeChange(mode)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === mode
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Color Code Legend (Clean unboxed metadata) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          {(['event', 'task', 'skill', 'break'] as ItemKind[]).map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-xs ${KIND_META[k].dotClass}`} />
              <span>{KIND_META[k].label}</span>
            </span>
          ))}
        </div>
        <span className="hidden sm:inline text-slate-400 dark:text-slate-500">
          Drag tasks between hours to switch slots · Double-click any slot to schedule
        </span>
      </div>

      {/* Animated Calendar Viewport */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${viewMode}-${formatDateISO(anchorDate)}`}
          initial={{ opacity: 0, x: navDirection === 0 ? 0 : navDirection * 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: navDirection === 0 ? 0 : navDirection * -18 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col flex-1 min-h-0"
        >
          {viewMode === 'week' && renderTimeGrid(weekDates)}
          {viewMode === 'day' && renderTimeGrid([anchorDate])}
          {viewMode === 'month' && renderMonthGrid()}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
