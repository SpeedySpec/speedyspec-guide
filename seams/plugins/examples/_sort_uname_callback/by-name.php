<?php
// Compares two plugins' names the way a person sorts them: ignoring case, with numbers in order.
$plugins = array(
	'b.php'  => array( 'Name' => 'Plugin 10' ),
	'c.php'  => array( 'Name' => 'plugin 9' ),
	'a.php'  => array( 'Name' => 'Apple' ),
);
uasort( $plugins, '_sort_uname_callback' );
return array( array_keys( $plugins ), _sort_uname_callback( array( 'Name' => 'a' ), array( 'Name' => 'A' ) ) );
