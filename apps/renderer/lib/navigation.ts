import {
  DEFAULT_NAVIGATION_DESTINATIONS,
  type NavigationDestination,
} from '@sona/domain/contracts/shell-bootstrap'

export function getNavigationDestinations(): NavigationDestination[] {
  return DEFAULT_NAVIGATION_DESTINATIONS
}
