<?php
// A $super_admins global (set in wp-config.php, say) is the list get_super_admins() answers. grant_super_admin() and
// revoke_super_admin() return false while it is set, as they do on any single site. The example removes the global.
global $super_admins;
$super_admins = array( 'ada', 'grace' );
$result       = array( get_super_admins(), grant_super_admin( 1 ), revoke_super_admin( 1 ) );
unset( $GLOBALS['super_admins'] );
return $result;
