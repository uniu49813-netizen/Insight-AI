import { db } from './index.ts';
import { users, userProfiles, friendships, userFollows, chatSessions, userTasks } from './schema.ts';
import { eq, or, and, ilike, ne, count, desc } from 'drizzle-orm';

export interface UserSummary {
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  bio?: string | null;
  status?: string | null;
  customStatus?: string | null;
  tags?: string[] | null;
  friendStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends';
  friendshipId?: number;
  isFollowing: boolean;
  isFollower: boolean;
  friendsCount?: number;
  followersCount?: number;
}

export interface DetailedProfile extends UserSummary {
  createdAt?: Date | null;
  chatsCount: number;
  tasksCompletedCount: number;
  followingCount: number;
}

export async function searchUsers(currentUserId: string, queryStr?: string, maxResults = 25): Promise<UserSummary[]> {
  try {
    const trimmed = (queryStr || '').trim();
    let userRecords;

    if (trimmed) {
      userRecords = await db.select({
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        photoUrl: users.photoUrl,
        bio: userProfiles.bio,
        status: userProfiles.status,
        customStatus: userProfiles.customStatus,
        tags: userProfiles.tags,
      })
      .from(users)
      .leftJoin(userProfiles, eq(users.uid, userProfiles.userId))
      .where(
        and(
          ne(users.uid, currentUserId),
          or(
            ilike(users.displayName, `%${trimmed}%`),
            ilike(users.email, `%${trimmed}%`)
          )
        )
      )
      .limit(maxResults);
    } else {
      // Suggest active or recent users
      userRecords = await db.select({
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        photoUrl: users.photoUrl,
        bio: userProfiles.bio,
        status: userProfiles.status,
        customStatus: userProfiles.customStatus,
        tags: userProfiles.tags,
      })
      .from(users)
      .leftJoin(userProfiles, eq(users.uid, userProfiles.userId))
      .where(ne(users.uid, currentUserId))
      .orderBy(desc(users.updatedAt))
      .limit(maxResults);
    }

    // Now enrich connection status for each user relative to currentUserId
    const results: UserSummary[] = [];

    for (const u of userRecords) {
      // Check friendship
      const fs = await db.select().from(friendships).where(
        or(
          and(eq(friendships.requesterId, currentUserId), eq(friendships.addresseeId, u.uid)),
          and(eq(friendships.requesterId, u.uid), eq(friendships.addresseeId, currentUserId))
        )
      ).limit(1);

      let friendStatus: UserSummary['friendStatus'] = 'none';
      let friendshipId: number | undefined;

      if (fs.length > 0) {
        friendshipId = fs[0].id;
        if (fs[0].status === 'accepted') {
          friendStatus = 'friends';
        } else if (fs[0].status === 'pending') {
          friendStatus = fs[0].requesterId === currentUserId ? 'pending_sent' : 'pending_received';
        }
      }

      // Check following (current user follows u)
      const followRec = await db.select().from(userFollows).where(
        and(eq(userFollows.followerId, currentUserId), eq(userFollows.followingId, u.uid))
      ).limit(1);

      // Check follower (u follows current user)
      const followerRec = await db.select().from(userFollows).where(
        and(eq(userFollows.followerId, u.uid), eq(userFollows.followingId, currentUserId))
      ).limit(1);

      results.push({
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        photoUrl: u.photoUrl,
        bio: u.bio,
        status: u.status || 'online',
        customStatus: u.customStatus,
        tags: Array.isArray(u.tags) ? (u.tags as string[]) : [],
        friendStatus,
        friendshipId,
        isFollowing: followRec.length > 0,
        isFollower: followerRec.length > 0,
      });
    }

    return results;
  } catch (error) {
    console.error('Database searchUsers failed:', error);
    throw new Error('Database searchUsers failed', { cause: error });
  }
}

export async function getUserProfile(targetUserId: string, currentUserId?: string): Promise<DetailedProfile | null> {
  try {
    const userRow = await db.select().from(users).where(eq(users.uid, targetUserId)).limit(1);
    if (!userRow || userRow.length === 0) return null;
    const u = userRow[0];

    const profileRow = await db.select().from(userProfiles).where(eq(userProfiles.userId, targetUserId)).limit(1);
    const p = profileRow[0] || null;

    // Friends count
    const friendsCountResult = await db.select({ count: count() }).from(friendships).where(
      and(
        eq(friendships.status, 'accepted'),
        or(eq(friendships.requesterId, targetUserId), eq(friendships.addresseeId, targetUserId))
      )
    );
    const friendsCount = Number(friendsCountResult[0]?.count || 0);

    // Followers count
    const followersCountResult = await db.select({ count: count() }).from(userFollows).where(
      eq(userFollows.followingId, targetUserId)
    );
    const followersCount = Number(followersCountResult[0]?.count || 0);

    // Following count
    const followingCountResult = await db.select({ count: count() }).from(userFollows).where(
      eq(userFollows.followerId, targetUserId)
    );
    const followingCount = Number(followingCountResult[0]?.count || 0);

    // Chats count
    const chatsResult = await db.select({ count: count() }).from(chatSessions).where(
      eq(chatSessions.userId, targetUserId)
    );
    const chatsCount = Number(chatsResult[0]?.count || 0);

    // Tasks completed count
    const tasksResult = await db.select({ count: count() }).from(userTasks).where(
      and(eq(userTasks.userId, targetUserId), eq(userTasks.completed, 1))
    );
    const tasksCompletedCount = Number(tasksResult[0]?.count || 0);

    let friendStatus: UserSummary['friendStatus'] = 'none';
    let friendshipId: number | undefined;
    let isFollowing = false;
    let isFollower = false;

    if (currentUserId && currentUserId !== targetUserId) {
      const fs = await db.select().from(friendships).where(
        or(
          and(eq(friendships.requesterId, currentUserId), eq(friendships.addresseeId, targetUserId)),
          and(eq(friendships.requesterId, targetUserId), eq(friendships.addresseeId, currentUserId))
        )
      ).limit(1);

      if (fs.length > 0) {
        friendshipId = fs[0].id;
        if (fs[0].status === 'accepted') {
          friendStatus = 'friends';
        } else if (fs[0].status === 'pending') {
          friendStatus = fs[0].requesterId === currentUserId ? 'pending_sent' : 'pending_received';
        }
      }

      const followRec = await db.select().from(userFollows).where(
        and(eq(userFollows.followerId, currentUserId), eq(userFollows.followingId, targetUserId))
      ).limit(1);
      isFollowing = followRec.length > 0;

      const followerRec = await db.select().from(userFollows).where(
        and(eq(userFollows.followerId, targetUserId), eq(userFollows.followingId, currentUserId))
      ).limit(1);
      isFollower = followerRec.length > 0;
    }

    return {
      uid: u.uid,
      email: u.email,
      displayName: u.displayName,
      photoUrl: u.photoUrl,
      bio: p?.bio || null,
      status: p?.status || 'online',
      customStatus: p?.customStatus || null,
      tags: Array.isArray(p?.tags) ? (p.tags as string[]) : [],
      createdAt: u.createdAt,
      friendStatus,
      friendshipId,
      isFollowing,
      isFollower,
      friendsCount,
      followersCount,
      followingCount,
      chatsCount,
      tasksCompletedCount,
    };
  } catch (error) {
    console.error('Database getUserProfile failed:', error);
    throw new Error('Database getUserProfile failed', { cause: error });
  }
}

export async function updateUserProfile(userId: string, data: { bio?: string; status?: string; customStatus?: string; tags?: string[] }) {
  try {
    const existing = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
    if (existing.length > 0) {
      const updated = await db.update(userProfiles)
        .set({
          ...(data.bio !== undefined ? { bio: data.bio } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.customStatus !== undefined ? { customStatus: data.customStatus } : {}),
          ...(data.tags !== undefined ? { tags: data.tags } : {}),
          updatedAt: new Date(),
        })
        .where(eq(userProfiles.userId, userId))
        .returning();
      return updated[0];
    } else {
      const inserted = await db.insert(userProfiles)
        .values({
          userId,
          bio: data.bio || null,
          status: data.status || 'online',
          customStatus: data.customStatus || null,
          tags: data.tags || [],
          updatedAt: new Date(),
        })
        .returning();
      return inserted[0];
    }
  } catch (error) {
    console.error('Database updateUserProfile failed:', error);
    throw new Error('Database updateUserProfile failed', { cause: error });
  }
}

export async function sendFriendRequest(requesterId: string, addresseeId: string) {
  if (requesterId === addresseeId) {
    throw new Error('Cannot send friend request to yourself');
  }

  try {
    // Check if relation already exists
    const existing = await db.select().from(friendships).where(
      or(
        and(eq(friendships.requesterId, requesterId), eq(friendships.addresseeId, addresseeId)),
        and(eq(friendships.requesterId, addresseeId), eq(friendships.addresseeId, requesterId))
      )
    ).limit(1);

    if (existing.length > 0) {
      const rel = existing[0];
      if (rel.status === 'accepted') {
        return { success: true, message: 'Already friends', friendship: rel };
      }
      if (rel.status === 'pending') {
        if (rel.requesterId === addresseeId) {
          // The other user already requested! Auto-accept into friendship
          const accepted = await db.update(friendships)
            .set({ status: 'accepted', updatedAt: new Date() })
            .where(eq(friendships.id, rel.id))
            .returning();
          return { success: true, message: 'Mutual request accepted!', friendship: accepted[0] };
        }
        return { success: true, message: 'Friend request already pending', friendship: rel };
      }
      // If was declined, reopen as pending
      const reopened = await db.update(friendships)
        .set({ requesterId, addresseeId, status: 'pending', updatedAt: new Date() })
        .where(eq(friendships.id, rel.id))
        .returning();
      return { success: true, message: 'Friend request sent', friendship: reopened[0] };
    }

    const inserted = await db.insert(friendships)
      .values({
        requesterId,
        addresseeId,
        status: 'pending',
      })
      .returning();

    return { success: true, message: 'Friend request sent', friendship: inserted[0] };
  } catch (error) {
    console.error('Database sendFriendRequest failed:', error);
    throw new Error('Database sendFriendRequest failed', { cause: error });
  }
}

export async function respondFriendRequest(userId: string, requestId: number, action: 'accept' | 'decline') {
  try {
    const existing = await db.select().from(friendships).where(eq(friendships.id, requestId)).limit(1);
    if (!existing || existing.length === 0) {
      throw new Error('Friend request not found');
    }

    const req = existing[0];
    if (req.addresseeId !== userId) {
      throw new Error('Unauthorized to respond to this friend request');
    }

    if (action === 'accept') {
      const updated = await db.update(friendships)
        .set({ status: 'accepted', updatedAt: new Date() })
        .where(eq(friendships.id, requestId))
        .returning();
      return { success: true, status: 'accepted', friendship: updated[0] };
    } else {
      const updated = await db.update(friendships)
        .set({ status: 'declined', updatedAt: new Date() })
        .where(eq(friendships.id, requestId))
        .returning();
      return { success: true, status: 'declined', friendship: updated[0] };
    }
  } catch (error) {
    console.error('Database respondFriendRequest failed:', error);
    throw new Error('Database respondFriendRequest failed', { cause: error });
  }
}

export async function removeFriendship(userId: string, targetUserId: string) {
  try {
    await db.delete(friendships).where(
      or(
        and(eq(friendships.requesterId, userId), eq(friendships.addresseeId, targetUserId)),
        and(eq(friendships.requesterId, targetUserId), eq(friendships.addresseeId, userId))
      )
    );
    return { success: true };
  } catch (error) {
    console.error('Database removeFriendship failed:', error);
    throw new Error('Database removeFriendship failed', { cause: error });
  }
}

export async function getFriendsList(userId: string) {
  try {
    const friendRelations = await db.select().from(friendships).where(
      and(
        eq(friendships.status, 'accepted'),
        or(eq(friendships.requesterId, userId), eq(friendships.addresseeId, userId))
      )
    );

    const friends: UserSummary[] = [];
    for (const rel of friendRelations) {
      const otherUid = rel.requesterId === userId ? rel.addresseeId : rel.requesterId;
      const otherUser = await db.select({
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        photoUrl: users.photoUrl,
        bio: userProfiles.bio,
        status: userProfiles.status,
        customStatus: userProfiles.customStatus,
        tags: userProfiles.tags,
      })
      .from(users)
      .leftJoin(userProfiles, eq(users.uid, userProfiles.userId))
      .where(eq(users.uid, otherUid))
      .limit(1);

      if (otherUser.length > 0) {
        const u = otherUser[0];
        friends.push({
          uid: u.uid,
          email: u.email,
          displayName: u.displayName,
          photoUrl: u.photoUrl,
          bio: u.bio,
          status: u.status || 'online',
          customStatus: u.customStatus,
          tags: Array.isArray(u.tags) ? (u.tags as string[]) : [],
          friendStatus: 'friends',
          friendshipId: rel.id,
          isFollowing: false, // can be computed on demand
          isFollower: false,
        });
      }
    }

    return friends;
  } catch (error) {
    console.error('Database getFriendsList failed:', error);
    throw new Error('Database getFriendsList failed', { cause: error });
  }
}

export async function getFriendRequests(userId: string) {
  try {
    // Incoming requests (requester wants to be friends with userId)
    const incomingRows = await db.select({
      id: friendships.id,
      createdAt: friendships.createdAt,
      requesterUid: users.uid,
      email: users.email,
      displayName: users.displayName,
      photoUrl: users.photoUrl,
      bio: userProfiles.bio,
      status: userProfiles.status,
    })
    .from(friendships)
    .innerJoin(users, eq(friendships.requesterId, users.uid))
    .leftJoin(userProfiles, eq(users.uid, userProfiles.userId))
    .where(and(eq(friendships.addresseeId, userId), eq(friendships.status, 'pending')))
    .orderBy(desc(friendships.createdAt));

    // Outgoing requests (userId sent to others)
    const outgoingRows = await db.select({
      id: friendships.id,
      createdAt: friendships.createdAt,
      addresseeUid: users.uid,
      email: users.email,
      displayName: users.displayName,
      photoUrl: users.photoUrl,
      bio: userProfiles.bio,
      status: userProfiles.status,
    })
    .from(friendships)
    .innerJoin(users, eq(friendships.addresseeId, users.uid))
    .leftJoin(userProfiles, eq(users.uid, userProfiles.userId))
    .where(and(eq(friendships.requesterId, userId), eq(friendships.status, 'pending')))
    .orderBy(desc(friendships.createdAt));

    return {
      incoming: incomingRows,
      outgoing: outgoingRows,
    };
  } catch (error) {
    console.error('Database getFriendRequests failed:', error);
    throw new Error('Database getFriendRequests failed', { cause: error });
  }
}

export async function followUser(followerId: string, followingId: string) {
  if (followerId === followingId) {
    throw new Error('Cannot follow yourself');
  }

  try {
    const existing = await db.select().from(userFollows).where(
      and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId))
    ).limit(1);

    if (existing.length > 0) {
      return { success: true, message: 'Already following', follow: existing[0] };
    }

    const inserted = await db.insert(userFollows)
      .values({
        followerId,
        followingId,
      })
      .returning();

    return { success: true, message: 'Followed successfully', follow: inserted[0] };
  } catch (error) {
    console.error('Database followUser failed:', error);
    throw new Error('Database followUser failed', { cause: error });
  }
}

export async function unfollowUser(followerId: string, followingId: string) {
  try {
    await db.delete(userFollows).where(
      and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId))
    );
    return { success: true, message: 'Unfollowed successfully' };
  } catch (error) {
    console.error('Database unfollowUser failed:', error);
    throw new Error('Database unfollowUser failed', { cause: error });
  }
}

export async function getFollowLists(userId: string) {
  try {
    // Users following this user (followers)
    const followers = await db.select({
      uid: users.uid,
      email: users.email,
      displayName: users.displayName,
      photoUrl: users.photoUrl,
      bio: userProfiles.bio,
      status: userProfiles.status,
      customStatus: userProfiles.customStatus,
    })
    .from(userFollows)
    .innerJoin(users, eq(userFollows.followerId, users.uid))
    .leftJoin(userProfiles, eq(users.uid, userProfiles.userId))
    .where(eq(userFollows.followingId, userId));

    // Users this user is following
    const following = await db.select({
      uid: users.uid,
      email: users.email,
      displayName: users.displayName,
      photoUrl: users.photoUrl,
      bio: userProfiles.bio,
      status: userProfiles.status,
      customStatus: userProfiles.customStatus,
    })
    .from(userFollows)
    .innerJoin(users, eq(userFollows.followingId, users.uid))
    .leftJoin(userProfiles, eq(users.uid, userProfiles.userId))
    .where(eq(userFollows.followerId, userId));

    return { followers, following };
  } catch (error) {
    console.error('Database getFollowLists failed:', error);
    throw new Error('Database getFollowLists failed', { cause: error });
  }
}

export async function getSocialSummary(userId: string) {
  try {
    const pendingReqResult = await db.select({ count: count() }).from(friendships).where(
      and(eq(friendships.addresseeId, userId), eq(friendships.status, 'pending'))
    );
    const pendingRequestsCount = Number(pendingReqResult[0]?.count || 0);

    const friendsResult = await db.select({ count: count() }).from(friendships).where(
      and(
        eq(friendships.status, 'accepted'),
        or(eq(friendships.requesterId, userId), eq(friendships.addresseeId, userId))
      )
    );
    const friendsCount = Number(friendsResult[0]?.count || 0);

    const followersResult = await db.select({ count: count() }).from(userFollows).where(
      eq(userFollows.followingId, userId)
    );
    const followersCount = Number(followersResult[0]?.count || 0);

    const followingResult = await db.select({ count: count() }).from(userFollows).where(
      eq(userFollows.followerId, userId)
    );
    const followingCount = Number(followingResult[0]?.count || 0);

    return {
      pendingRequestsCount,
      friendsCount,
      followersCount,
      followingCount,
    };
  } catch (error) {
    console.error('Database getSocialSummary failed:', error);
    return {
      pendingRequestsCount: 0,
      friendsCount: 0,
      followersCount: 0,
      followingCount: 0,
    };
  }
}
