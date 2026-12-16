"use client";

import { XIcon } from "lucide-react";
import { AgentChat } from "@/components/agent-chat";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";

export function AgentSidebar() {
  const { isMobile, setOpen, setOpenMobile } = useSidebar();

  const close = () => (isMobile ? setOpenMobile(false) : setOpen(false));

  return (
    <Sidebar
      side="right"
      collapsible="offcanvas"
      mobileTitle="Ship It Shop Agent"
      mobileDescription="Ask the shopping assistant about products or returns."
    >
      <SidebarHeader className="flex-row items-center justify-between">
        <div className="px-2 py-1.5 text-sm font-semibold">
          Ship It Shop Agent
        </div>
        <button
          type="button"
          onClick={close}
          className="mr-2 rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </button>
      </SidebarHeader>
      <SidebarContent className="overflow-hidden p-0">
        <AgentChat />
      </SidebarContent>
    </Sidebar>
  );
}
