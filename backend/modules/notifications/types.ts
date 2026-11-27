/** Something a user should know about one proposal: they were asked to review it, or it was reviewed. */
export type Notification = {
  id: number;
  proposalId: number;
  message: string;
  read: boolean;
  createdAt: string;
};
