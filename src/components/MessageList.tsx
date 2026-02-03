import type { Component } from 'solid-js';
import { For } from 'solid-js';
import { messages } from '../stores/chatStore';
import MessageItem from './MessageItem';

const MessageList: Component = () => {
  return (
    <div class="flex-1 overflow-y-auto px-4 md:px-6 py-6 md:py-8 pb-32 md:pb-40">
      <div class="max-w-4xl mx-auto">
        <For each={messages}>
          {(message) => <MessageItem message={message} />}
        </For>
      </div>
    </div>
  );
};

export default MessageList;

