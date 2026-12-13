<?php
// The drop-in files WordPress knows, each with its description and the constant that turns it on, or true when the file alone does.
$dropins = _get_dropins();
return array( count( $dropins ) > 5, $dropins['object-cache.php'], $dropins['advanced-cache.php'] );
