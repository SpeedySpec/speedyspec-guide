<?php
// The roles the current user may give, with their names and capabilities; filtered by editable_roles.
require_once ABSPATH . 'wp-admin/includes/user.php';

return array_keys( get_editable_roles() );
