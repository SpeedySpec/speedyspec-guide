<?php
// Resuming removes the plugin from the paused list; with nothing to remove, as outside recovery mode, it answers a WP_Error.
$result = resume_plugin( 'hello.php' );
return array( $result->get_error_code(), $result->get_error_message() );
