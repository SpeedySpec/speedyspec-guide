<?php
// Permalinks are "index" permalinks when the structure starts with the index file (PATHINFO permalinks), so a rule
// needs no server rewrite; plain permalinks are not, and neither is a structure without index.php.
$r = $GLOBALS['wp_rewrite'];
$checks = array();
foreach ( array( '', '/%postname%/', '/index.php/%postname%/' ) as $structure ) {
	$r->permalink_structure = $structure;
	$checks[ $structure ] = array( $r->using_permalinks(), $r->using_index_permalinks(), $r->using_mod_rewrite_permalinks() );
}
return $checks;
