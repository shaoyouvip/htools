import { CircleArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  loadDatabaseSchemaStatus,
  migrateDatabaseSchema,
  saveDatabaseStoragePlan
} from "../../admin-api";
import type { getAdminMaintenanceText } from "../../admin-text";
import type { Messages } from "../../i18n";
import { getLocalizedErrorMessage } from "../../site-helpers";
import type { DatabaseSchemaStatus, DatabaseStoragePlan } from "../../types";
import { useLoadingSkeleton } from "../../useLoadingSkeleton";
import { AdminConfirmDialog } from "../AdminDialog";
import { AdminSettingsLoadError } from "../AdminPanelStates";
import { AdminSelect } from "../AdminSelect";
import {
  AdminSkeletonLines,
  getAdminLoadingProps
} from "../admin-skeletons";

const DATABASE_PLAN_LIMITS: Record<DatabaseStoragePlan, number> = {
  free: 500 * 1024 ** 2,
  paid: 10 * 1024 ** 3
};

function formatDatabaseSize(bytes: number | null, unavailable: string) {
  if (bytes === null || !Number.isFinite(bytes)) return unavailable;
  if (bytes === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[index]}`;
}

export function DatabaseMaintenanceCard({
  maintenanceText,
  reloadKey,
  setStatus,
  t,
  token
}: {
  maintenanceText: ReturnType<typeof getAdminMaintenanceText>;
  reloadKey: number;
  setStatus: (status: string) => void;
  t: Messages;
  token: string;
}) {
  const [database, setDatabase] = useState<DatabaseSchemaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [confirming, setConfirming] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [storagePlan, setStoragePlan] = useState<DatabaseStoragePlan>("free");
  const [savingPlan, setSavingPlan] = useState(false);
  const loadRequestRef = useRef(0);
  const writeInProgressRef = useRef(false);
  const showSkeleton = useLoadingSkeleton(loading, 0);
  const canMigrate =
    database?.state === "needs-initialization" ||
    database?.state === "needs-upgrade";
  const actionLabel = database?.state === "needs-initialization"
    ? maintenanceText.databaseInitialize
    : maintenanceText.databaseUpgrade;
  const storageLimit = DATABASE_PLAN_LIMITS[storagePlan];
  const storageUsage =
    database?.databaseSize === null || database?.databaseSize === undefined
      ? null
      : (database.databaseSize / storageLimit) * 100;
  const storageProgress = storageUsage === null ? 0 : Math.min(storageUsage, 100);

  async function loadStatus(signal?: AbortSignal) {
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    try {
      const status = await loadDatabaseSchemaStatus(token, { signal });
      if (signal?.aborted || loadRequestRef.current !== requestId) return;
      setDatabase(status);
      setStoragePlan(status.storagePlan);
      setLoadError(null);
    } catch (error) {
      if (!signal?.aborted && loadRequestRef.current === requestId) {
        setLoadError(error);
      }
    } finally {
      if (!signal?.aborted && loadRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadStatus(controller.signal);
    return () => {
      controller.abort();
      loadRequestRef.current += 1;
    };
  }, [reloadKey, token]);

  async function confirmMigration() {
    if (writeInProgressRef.current) return;
    writeInProgressRef.current = true;
    setConfirming(false);
    setMigrating(true);

    try {
      const status = await migrateDatabaseSchema(token);
      setDatabase(status);
      setStoragePlan(status.storagePlan);
      setStatus(maintenanceText.databaseUpgradeSuccess(status.currentVersion));
    } catch (error) {
      let statusAfterFailure: DatabaseSchemaStatus | null = null;
      await new Promise<void>((resolve) => {
        globalThis.setTimeout(resolve, 400);
      });
      try {
        statusAfterFailure = await loadDatabaseSchemaStatus(token);
      } catch {
        // Keep the original migration error when the confirmation read also fails.
      }

      if (statusAfterFailure?.state === "ready") {
        setDatabase(statusAfterFailure);
        setStoragePlan(statusAfterFailure.storagePlan);
        setStatus(
          maintenanceText.databaseUpgradeSuccess(statusAfterFailure.currentVersion)
        );
      } else {
        if (statusAfterFailure) {
          setDatabase(statusAfterFailure);
          setStoragePlan(statusAfterFailure.storagePlan);
        }
        setStatus(
          `${maintenanceText.databaseUpgradeFailed} ${getLocalizedErrorMessage(error, t)}`.trim()
        );
      }
    } finally {
      writeInProgressRef.current = false;
      setMigrating(false);
    }
  }

  async function changeStoragePlan(nextPlan: DatabaseStoragePlan) {
    if (savingPlan || nextPlan === storagePlan) return;
    const previousPlan = storagePlan;
    setStoragePlan(nextPlan);
    setSavingPlan(true);
    try {
      setStoragePlan(await saveDatabaseStoragePlan(nextPlan, token));
    } catch (error) {
      setStoragePlan(previousPlan);
      setStatus(getLocalizedErrorMessage(error, t));
    } finally {
      setSavingPlan(false);
    }
  }

  return (
    <>
      <article
        aria-label={maintenanceText.databaseTitle}
        className="source-public-card database-maintenance-card"
        {...getAdminLoadingProps(loading && !loadError, showSkeleton)}
      >
        {loadError ? (
          <AdminSettingsLoadError
            isRetrying={loading}
            message={getLocalizedErrorMessage(loadError, t)}
            onRetry={() => void loadStatus()}
            retryLabel={maintenanceText.systemRetry}
            title={maintenanceText.databaseTitle}
          />
        ) : (
          <div className="database-storage-panel">
            <div className="database-storage-heading">
              <div className="database-storage-copy">
                <h3>{maintenanceText.databaseStorageTitle}</h3>
                <p>{maintenanceText.databaseStorageDescription}</p>
              </div>
              <div className="source-url-field database-plan-select">
                <span>{maintenanceText.databasePlanLabel}</span>
                <AdminSelect
                  aria-label={maintenanceText.databasePlanLabel}
                  disabled={savingPlan}
                  options={[
                    { value: "free", label: maintenanceText.databasePlanFree },
                    { value: "paid", label: maintenanceText.databasePlanPaid }
                  ]}
                  value={storagePlan}
                  onChange={(nextPlan) => void changeStoragePlan(nextPlan)}
                />
              </div>
            </div>

            <div className="database-version-banner" aria-live="polite">
              <span>
                {!database
                  ? " "
                  : database.state === "incompatible"
                    ? maintenanceText.databaseIncompatibleHint
                    : maintenanceText.databaseVersionSummary(
                        database.currentVersion,
                        database.targetVersion
                      )}
              </span>
              {canMigrate ? (
                <button
                  aria-label={actionLabel}
                  className="primary-button database-upgrade-trigger"
                  disabled={migrating}
                  type="button"
                  onClick={() => setConfirming(true)}
                >
                  <CircleArrowUp aria-hidden="true" size={15} />
                  <span>{actionLabel}</span>
                </button>
              ) : null}
            </div>

            <div className="database-storage-grid">
              <div className="database-storage-stat">
                <span>{maintenanceText.databaseCurrentSize}</span>
                <strong>
                  {formatDatabaseSize(
                    database?.databaseSize ?? null,
                    maintenanceText.databaseUnavailable
                  )}
                </strong>
              </div>
              <div className="database-storage-stat">
                <span>{maintenanceText.databaseCapacityLimit}</span>
                <strong>
                  {formatDatabaseSize(storageLimit, maintenanceText.databaseUnavailable)}
                </strong>
              </div>
            </div>

            <div className="database-storage-progress">
              <div className="database-storage-progress-label">
                <span>{maintenanceText.databaseUsage}</span>
                <span className="database-storage-progress-value">
                  {storageUsage === null ? "—" : `${storageUsage.toFixed(2)}%`}
                </span>
              </div>
              <div
                aria-label={maintenanceText.databaseUsage}
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={storageProgress}
                className="database-storage-track"
                role="progressbar"
              >
                <span
                  className="database-storage-fill"
                  style={{ width: `${storageProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}
        <AdminSkeletonLines loading={loading && !loadError} visible={showSkeleton} />
      </article>

      {confirming && database ? (
        <AdminConfirmDialog
          cancelLabel={t.status.deleteCancel}
          closeLabel={t.actions.close}
          confirmLabel={t.actions.confirm}
          description={maintenanceText.databaseUpgradeConfirmDescription(
            database.currentVersion,
            database.targetVersion
          )}
          descriptionId="database-upgrade-description"
          disabled={migrating}
          onCancel={() => setConfirming(false)}
          onConfirm={() => void confirmMigration()}
          title={maintenanceText.databaseUpgradeConfirmTitle}
        />
      ) : null}
    </>
  );
}
