import { PrivateChats } from "./PrivateChats";

interface LimitedChatTabProps {
  userCode: string;
}

export const LimitedChatTab = (props: LimitedChatTabProps) => <PrivateChats {...props} />;
