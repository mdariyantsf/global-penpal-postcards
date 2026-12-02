import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronDown, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

export function AccountMenu({ onSignOut }: { onSignOut: () => void }) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" aria-label="Account menu"><User className="size-4" /><ChevronDown className="size-4" /></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem asChild><Link to="/study"><BookOpen />AI Study Guide</Link></DropdownMenuItem>
      <DropdownMenuItem asChild><Link to="/profile"><User />My profile</Link></DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={onSignOut}><LogOut />Log out</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}