'use server';

import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';

/**
 * API endpoint to get the count of users who have solved today's daily puzzle.
 * Reads the atomic counter written by /api/stats/record-solve (dailyStats/{date}),
 * falling back to scanning profiles with daily.history[date].result === 'won'.
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const rawDate = searchParams.get('date');
        const dateStr = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
            ? rawDate
            : new Date().toISOString().split('T')[0];

        let solvedCount = 0;

        const statsSnap = await adminDb.collection('dailyStats').doc(dateStr).get();
        if (statsSnap.exists) {
            const count = statsSnap.data()?.solverCount;
            if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
                solvedCount = count;
            }
        }

        if (solvedCount === 0) {
            const profilesSnapshot = await adminDb
                .collection('profiles')
                .where('daily.lastSolvedDate', '==', dateStr)
                .limit(1000)
                .get();

            profilesSnapshot.docs.forEach((doc) => {
                const entry = doc.data()?.daily?.history?.[dateStr];
                if (entry && (entry.result === 'won' || entry.solved === true)) {
                    solvedCount += 1;
                }
            });
        }

        return NextResponse.json(
            { count: solvedCount, date: dateStr },
            { headers: { 'Cache-Control': 'no-store' } }
        );
    } catch (error) {
        console.error('Failed to fetch daily solver count', error);
        return NextResponse.json({ error: 'Unable to fetch count', count: 0 }, { status: 500 });
    }
}
