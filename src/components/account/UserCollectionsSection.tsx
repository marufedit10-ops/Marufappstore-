import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FolderPlus, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStore } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';
import { communityRepo } from '../../services/communityRepository';
import type { UserCustomCollection } from '../../types/moderation';

export function UserCollectionsSection() {
  const { user } = useAuth();
  const { apps, featureFlags, isAppLiveNow } = useStore();
  const { notify } = useToast();

  const [lists, setLists] = useState<UserCustomCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [pickByList, setPickByList] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user || !featureFlags.userCollections) {
      setLoading(false);
      return;
    }
    let mounted = true;
    void communityRepo
      .fetchUserCollections(user.uid)
      .then((data) => {
        if (mounted) setLists(data);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user, featureFlags.userCollections]);

  if (!user || !featureFlags.userCollections) return null;

  const liveApps = apps.filter(isAppLiveNow);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      notify('Enter a collection name (at least 2 characters).', 'error');
      return;
    }
    setCreating(true);
    const now = new Date().toISOString();
    const record: UserCustomCollection = {
      id: `ulist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: user.uid,
      name: cleanName.slice(0, 60),
      description: description.trim().slice(0, 240) || undefined,
      appIds: [],
      createdAt: now,
      updatedAt: now,
    };
    try {
      await communityRepo.saveUserCollection(record);
      setLists((prev) => [record, ...prev]);
      setName('');
      setDescription('');
      notify('Custom collection created.', 'success');
    } catch {
      notify('Could not create collection.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleAddApp = async (list: UserCustomCollection) => {
    const appId = pickByList[list.id];
    if (!appId || list.appIds.includes(appId)) return;
    if (list.appIds.length >= 50) {
      notify('Maximum 50 apps per collection.', 'error');
      return;
    }
    const updated: UserCustomCollection = {
      ...list,
      appIds: [...list.appIds, appId],
      updatedAt: new Date().toISOString(),
    };
    try {
      await communityRepo.saveUserCollection(updated);
      setLists((prev) => prev.map((l) => (l.id === list.id ? updated : l)));
      setPickByList((prev) => ({ ...prev, [list.id]: '' }));
      notify('App added to collection.', 'success');
    } catch {
      notify('Unable to update collection.', 'error');
    }
  };

  const handleRemoveApp = async (list: UserCustomCollection, appId: string) => {
    const updated: UserCustomCollection = {
      ...list,
      appIds: list.appIds.filter((id) => id !== appId),
      updatedAt: new Date().toISOString(),
    };
    try {
      await communityRepo.saveUserCollection(updated);
      setLists((prev) => prev.map((l) => (l.id === list.id ? updated : l)));
    } catch {
      notify('Unable to remove app from collection.', 'error');
    }
  };

  const handleDeleteList = async (listId: string) => {
    try {
      await communityRepo.deleteUserCollection(user.uid, listId);
      setLists((prev) => prev.filter((l) => l.id !== listId));
      notify('Collection deleted.', 'info');
    } catch {
      notify('Unable to delete collection.', 'error');
    }
  };

  return (
    <div className="pt-5 border-t border-white/[0.08] space-y-4">
      <div className="flex items-center gap-2">
        <FolderPlus className="w-4.5 h-4.5 text-[#F4CF6A]" />
        <h3 className="font-display text-base font-semibold text-[#F7F7FA]">
          My Custom Collections
        </h3>
      </div>

      <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New list name (e.g. Daily Tools)"
          maxLength={60}
          className="sm:col-span-2 rounded-xl bg-[#0D0D11] border border-white/12 px-3.5 py-2 text-xs text-[#F7F7FA] placeholder:text-[#74747F] focus:outline-none focus:border-[#F4CF6A]/60"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional note"
          maxLength={240}
          className="sm:col-span-2 rounded-xl bg-[#0D0D11] border border-white/12 px-3.5 py-2 text-xs text-[#F7F7FA] placeholder:text-[#74747F] focus:outline-none focus:border-[#F4CF6A]/60"
        />
        <button
          type="submit"
          disabled={creating}
          className="gold-button rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create</span>
        </button>
      </form>

      {loading ? (
        <p className="text-xs text-[#A8A8B3]">Loading your collections...</p>
      ) : lists.length === 0 ? (
        <p className="text-xs text-[#74747F]">
          Organize your favorite listings into private custom collections synced to your account.
        </p>
      ) : (
        <div className="space-y-3">
          {lists.map((list) => (
            <div key={list.id} className="glass-subtle rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-[#F7F7FA]">{list.name}</h4>
                  {list.description && (
                    <p className="text-xs text-[#A8A8B3]">{list.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteList(list.id)}
                  aria-label={`Delete ${list.name}`}
                  className="p-1.5 rounded-lg text-[#74747F] hover:text-rose-400 hover:bg-white/[0.05]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {list.appIds.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {list.appIds.map((appId) => {
                    const app = apps.find((a) => a.id === appId);
                    return (
                      <span
                        key={appId}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-xs text-[#E4E4EA]"
                      >
                        {app ? (
                          <Link to={`/apps/${app.slug}`} className="hover:text-[#F4CF6A]">
                            {app.name}
                          </Link>
                        ) : (
                          <span>{appId}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleRemoveApp(list, appId)}
                          aria-label="Remove app from list"
                          className="text-[#74747F] hover:text-rose-400"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="flex gap-2">
                <select
                  value={pickByList[list.id] || ''}
                  onChange={(e) => setPickByList((prev) => ({ ...prev, [list.id]: e.target.value }))}
                  className="flex-1 rounded-xl bg-[#0D0D11] border border-white/12 px-3 py-1.5 text-xs text-[#F7F7FA]"
                >
                  <option value="">Add a published app...</option>
                  {liveApps
                    .filter((a) => !list.appIds.includes(a.id))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleAddApp(list)}
                  disabled={!pickByList[list.id]}
                  className="gold-outline-button px-3 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  Add
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
