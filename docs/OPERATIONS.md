# Closed-pilot operations

## Phase 0 release gate

Keep the current production release in place until every Phase 0 acceptance
check passes. Work on later phases starts after that gate passes.

Run schema changes explicitly against the approved staging database first:

    npm ci
    npm run db:migrate
    npm run build -- --webpack
    npm run typecheck -- --incremental false
    npm run test:matching

The migration runner uses a transaction and a database advisory lock. It records
each migration in schema_migrations. The app no longer creates the deal and
Growth Engine tables during requests.

## Restore drill

Pending. Run a provider backup restore into an isolated staging database, never
over production. Record the backup timestamp, restore start and finish,
recovered data watermark, and the results of the PostgreSQL journey checks.
The targets are restore time at most four hours and a data loss window of at
most 24 hours. Provider backup policy and alert delivery remain unverified.

## Remaining Phase 0 checks

Verified-recipient email templates and rate limits, object size/type integrity
and private download verification, complete audit coverage, broader mutation
rate-limit coverage and tenant checks,
and the restore and monitoring drills remain open. Deal email is disabled while
verified delivery is unavailable. Existing offer and offer-reply concurrency
controls remain in place.

## Staging cutover for database-backed sessions

Migration 005 adds revocable sessions and persistent request-rate buckets.
Apply it to the isolated staging database before deploying that revision.
Verify the preview is assigned staging credentials and the production project
still uses its production database before testing writes. Existing sign-in
cookies from before this migration require a new sign-in. Confirm logout
revokes that specific session and that the same account's other session still
works. Plan scheduled deletion of expired sessions and stale rate buckets
before higher traffic.
