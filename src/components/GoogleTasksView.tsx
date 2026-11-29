import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Calendar,
  Clock,
  RefreshCw,
  AlertCircle,
  ListTodo,
  ExternalLink
} from 'lucide-react';
import {
  fetchTasks,
  createGoogleTask,
  updateGoogleTaskStatus,
  deleteGoogleTask,
  fetchTaskLists,
  GoogleTaskItem,
  GoogleTaskList
} from '../lib/workspace';

interface GoogleTasksViewProps {
  token: string | null;
  onOpenConfirm: (config: {
    title: string;
    description: string;
    confirmText: string;
    isDestructive: boolean;
    onConfirm: () => Promise<void>;
  }) => void;
  showToast: (msg: string, isErr?: boolean) => void;
  onSyncWorkspace?: () => void;
}

export function GoogleTasksView({ token, onOpenConfirm, showToast, onSyncWorkspace }: GoogleTasksViewProps) {
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('@default');
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);

  // New task inputs
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Load lists
  const loadLists = async () => {
    if (!token) return;
    try {
      const lists = await fetchTaskLists(token);
      setTaskLists(lists);
      setAuthError(null);
    } catch (e: any) {
      console.warn('Could not load tasklists:', e);
      if (String(e?.message || '').toLowerCase().includes('scope') || String(e?.message || '').includes('401') || String(e?.message || '').includes('403')) {
        setAuthError(e?.message || 'Google Tasks authorization required');
      }
    }
  };

  // Load tasks
  const loadTasks = async (listId = selectedListId) => {
    if (!token) return;
    setLoading(true);
    try {
      const items = await fetchTasks(token, listId, showCompleted);
      setTasks(items);
      setAuthError(null);
    } catch (err: any) {
      const msg = err.message || 'Error loading Google Tasks';
      if (msg.toLowerCase().includes('scope') || msg.includes('401') || msg.includes('403') || msg.toLowerCase().includes('credential')) {
        setAuthError(msg);
      }
      showToast(msg, true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadLists();
      loadTasks(selectedListId);
    }
  }, [token, selectedListId, showCompleted]);

  // Toggle status
  const handleToggleTask = async (task: GoogleTaskItem) => {
    if (!token) return;
    const nextCompleted = task.status !== 'completed';
    // Optimistic update
    setTasks(prev =>
      prev.map(t =>
        t.id === task.id
          ? { ...t, status: nextCompleted ? 'completed' : 'needsAction' }
          : t
      )
    );

    try {
      await updateGoogleTaskStatus(token, task.id, nextCompleted, selectedListId);
      showToast(nextCompleted ? 'Task marked as completed' : 'Task marked as pending');
    } catch (err: any) {
      showToast(err.message || 'Failed to update task', true);
      loadTasks(selectedListId);
    }
  };

  // Create Task with confirmation dialog (workspace mutation requirement)
  const handleCreateTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    const listName = taskLists.find(l => l.id === selectedListId)?.title || 'My Tasks';
    onOpenConfirm({
      title: 'Create Google Task',
      description: `Add new task "${taskTitle.trim()}" to list "${listName}"${
        taskDueDate ? ` due on ${new Date(taskDueDate).toLocaleDateString()}` : ''
      }?`,
      confirmText: 'Add Task',
      isDestructive: false,
      onConfirm: async () => {
        if (!token) return;
        setIsCreating(true);
        try {
          await createGoogleTask(
            token,
            {
              title: taskTitle.trim(),
              notes: taskNotes.trim() || undefined,
              due: taskDueDate || undefined
            },
            selectedListId
          );
          showToast('Google Task created successfully!');
          setTaskTitle('');
          setTaskNotes('');
          setTaskDueDate('');
          setIsNewTaskOpen(false);
          loadTasks(selectedListId);
        } catch (err: any) {
          showToast(err.message || 'Failed to create task', true);
        } finally {
          setIsCreating(false);
        }
      }
    });
  };

  // Delete task
  const requestDeleteTask = (task: GoogleTaskItem) => {
    onOpenConfirm({
      title: 'Delete Google Task',
      description: `Are you sure you want to delete task "${task.title}"? This cannot be undone.`,
      confirmText: 'Delete Task',
      isDestructive: true,
      onConfirm: async () => {
        if (!token) return;
        try {
          await deleteGoogleTask(token, task.id, selectedListId);
          showToast('Task deleted');
          setTasks(prev => prev.filter(t => t.id !== task.id));
        } catch (err: any) {
          showToast(err.message || 'Failed to delete task', true);
        }
      }
    });
  };

  const pendingCount = tasks.filter(t => t.status !== 'completed').length;
  const completedCount = tasks.filter(t => t.status === 'completed').length;

  return (
    <div className="h-full flex flex-col space-y-3">
      {/* Top Bar: Lists Selector & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-1">
        <div className="flex items-center gap-2">
          {taskLists.length > 0 && (
            <select
              value={selectedListId}
              onChange={e => setSelectedListId(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500/50"
            >
              {taskLists.map((l, idx) => (
                <option key={`${l.id || 'list'}-${idx}`} value={l.id} className="bg-zinc-900 text-white">
                  {l.title}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => loadTasks(selectedListId)}
            disabled={loading}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition-colors"
            title="Refresh Tasks"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
          </button>

          <span className="text-xs text-white/50">
            {pendingCount} pending, {completedCount} completed
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-white/60 cursor-pointer pr-1">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={e => setShowCompleted(e.target.checked)}
              className="rounded bg-white/10 text-cyan-500 focus:ring-0"
            />
            <span>Show completed</span>
          </label>

          <button
            onClick={() => setIsNewTaskOpen(prev => !prev)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-medium transition-all shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* Auth / Scope Error Banner */}
      {authError && (
        <div className="flex items-center justify-between gap-3 p-3 bg-amber-500/15 border border-amber-500/30 rounded-xl text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Google Tasks authorization required or expired.</span>
          </div>
          {onSyncWorkspace && (
            <button
              onClick={onSyncWorkspace}
              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-[11px] font-medium transition-colors shrink-0"
            >
              Re-sync Account
            </button>
          )}
        </div>
      )}

      {/* New Task Creator Drawer */}
      {isNewTaskOpen && (
        <form
          onSubmit={handleCreateTaskSubmit}
          className="p-3.5 bg-cyan-950/20 border border-cyan-500/30 rounded-2xl space-y-2.5 shadow-md animate-fadeIn"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-cyan-200">New Google Task</span>
            <button
              type="button"
              onClick={() => setIsNewTaskOpen(false)}
              className="text-white/40 hover:text-white text-xs"
            >
              Cancel
            </button>
          </div>

          <input
            type="text"
            required
            placeholder="What needs to be done?"
            value={taskTitle}
            onChange={e => setTaskTitle(e.target.value)}
            className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder-white/40 focus:outline-none focus:border-cyan-500/50"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="date"
              value={taskDueDate}
              onChange={e => setTaskDueDate(e.target.value)}
              className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs text-white/80 focus:outline-none focus:border-cyan-500/50"
            />
            <input
              type="text"
              placeholder="Notes or description (optional)"
              value={taskNotes}
              onChange={e => setTaskNotes(e.target.value)}
              className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs text-white/80 focus:outline-none focus:border-cyan-500/50"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isCreating || !taskTitle.trim()}
              className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-medium transition-all disabled:opacity-40"
            >
              {isCreating ? 'Adding...' : 'Add to Google Tasks'}
            </button>
          </div>
        </form>
      )}

      {/* Task Item List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-cyan-400" />
            <span>Loading Google Tasks...</span>
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs gap-2 border border-dashed border-white/10 rounded-2xl">
            <ListTodo className="w-8 h-8 text-white/20" />
            <span>No tasks in this list. Click &quot;Add Task&quot; to create one.</span>
          </div>
        ) : (
          tasks.map((task, idx) => {
            const isDone = task.status === 'completed';
            return (
              <div
                key={`${task.id || 'gtask'}-${idx}`}
                className={`p-3 rounded-2xl border transition-all flex items-start justify-between gap-3 group ${
                  isDone
                    ? 'bg-white/[0.02] border-white/5 opacity-60'
                    : 'bg-white/5 hover:bg-white/[0.07] border-white/10'
                }`}
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                  <button
                    onClick={() => handleToggleTask(task)}
                    className="mt-0.5 text-white/50 hover:text-cyan-400 transition-colors"
                  >
                    {isDone ? (
                      <CheckSquare className="w-4 h-4 text-cyan-400" />
                    ) : (
                      <Square className="w-4 h-4 text-white/40" />
                    )}
                  </button>

                  <div className="space-y-0.5 min-w-0">
                    <h4
                      className={`text-xs font-medium truncate ${
                        isDone ? 'line-through text-white/40' : 'text-white'
                      }`}
                    >
                      {task.title}
                    </h4>

                    {task.notes && (
                      <p className="text-[11px] text-white/50 line-clamp-2">{task.notes}</p>
                    )}

                    {task.due && (
                      <div className="flex items-center gap-1 text-[10px] text-cyan-300/80 pt-0.5">
                        <Calendar className="w-3 h-3 text-cyan-400" />
                        <span>Due {new Date(task.due).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => requestDeleteTask(task)}
                    className="p-1.5 rounded-lg text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
